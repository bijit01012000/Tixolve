package com.tixolve.knowledge.service;

import com.tixolve.knowledge.dto.response.ChunkResult;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
public class SearchService {

    private static final Logger log = LoggerFactory.getLogger(SearchService.class);

    // RRF constant — dampens the impact of very high-ranked results.
    // k=60 is the standard value from the original RRF paper (Cormack et al. 2009).
    private static final int RRF_K = 60;

    private final EmbeddingModel embeddingModel;
    private final JdbcTemplate   jdbc;
    private final Counter        searchRequests;
    private final Counter        searchHits;

    public SearchService(EmbeddingModel embeddingModel, JdbcTemplate jdbc, MeterRegistry meterRegistry) {
        this.embeddingModel = embeddingModel;
        this.jdbc           = jdbc;
        this.searchRequests = Counter.builder("knowledge.search.requests")
            .description("Hybrid search calls")
            .register(meterRegistry);
        this.searchHits     = Counter.builder("knowledge.search.hits")
            .description("Hybrid search calls that returned at least one result — divide by knowledge_search_requests_total for hit rate")
            .register(meterRegistry);
    }

    // ── Hybrid search: vector + keyword → RRF merge ───────────────────────────
    // INTERVIEW NOTE: Pure vector search handles semantic paraphrasing.
    // Pure keyword search handles exact matches (ticket IDs, product names,
    // version numbers). RRF combines both ranked lists without requiring
    // score normalization — rank positions are comparable, raw scores are not.

    public List<ChunkResult> search(String query, String tenantId, int topK) {
        log.debug("Hybrid search: query='{}' tenantId='{}' topK={}", query, tenantId, topK);
        searchRequests.increment();

        // Run both searches — in production these could be parallelized
        float[] queryVector   = embeddingModel.embed(query);
        List<ChunkResult> vectorResults  = vectorSearch(queryVector, tenantId, 20);
        List<ChunkResult> keywordResults = keywordSearch(query, tenantId, 20);

        List<ChunkResult> merged = reciprocalRankFusion(vectorResults, keywordResults, topK);
        if (!merged.isEmpty()) searchHits.increment();
        return merged;
    }

    // ── Vector search: cosine similarity via pgvector <=> operator ────────────
    // <=> is pgvector's cosine distance operator (1 - cosine_similarity).
    // Lower value = more similar. ORDER BY ASC gives most similar first.
    // The HNSW index on chunk_embeddings makes this O(log n) rather than O(n).

    private List<ChunkResult> vectorSearch(float[] queryVector, String tenantId, int limit) {
        String vectorStr = toVectorString(queryVector);

        String sql = """
            SELECT
                c.id::text                                               AS chunk_id,
                c.document_id::text                                      AS document_id,
                c.chunk_index,
                c.content,
                c.source_page,
                d.filename,
                1 - (e.embedding <=> ?::vector)                         AS similarity_score
            FROM chunk_embeddings e
            JOIN document_chunks c  ON e.chunk_id    = c.id
            JOIN documents       d  ON c.document_id = d.id
            WHERE d.tenant_id = ?
              AND d.status    = 'COMPLETED'
            ORDER BY e.embedding <=> ?::vector
            LIMIT ?
            """;

        return jdbc.query(sql,
            (rs, rowNum) -> new ChunkResult(
                rs.getString("chunk_id"),
                rs.getString("document_id"),
                rs.getInt("chunk_index"),
                rs.getString("content"),
                rs.getObject("source_page") != null ? rs.getInt("source_page") : null,
                rs.getString("filename"),
                rs.getDouble("similarity_score"),
                0.0
            ),
            vectorStr, tenantId, vectorStr, limit
        );
    }

    // ── Keyword search: PostgreSQL full-text (tsvector / tsquery) ────────────
    // plainto_tsquery converts the user's natural language query into a tsquery.
    // to_tsvector builds a lexeme index from the chunk content.
    // ts_rank weights matches by position and frequency within the document.
    // The GIN index on to_tsvector(content) makes this efficient.

    private List<ChunkResult> keywordSearch(String query, String tenantId, int limit) {
        String sql = """
            SELECT
                c.id::text                                                  AS chunk_id,
                c.document_id::text                                         AS document_id,
                c.chunk_index,
                c.content,
                c.source_page,
                d.filename,
                ts_rank(to_tsvector('english', c.content),
                        plainto_tsquery('english', ?))                      AS similarity_score
            FROM document_chunks c
            JOIN documents d ON c.document_id = d.id
            WHERE d.tenant_id = ?
              AND d.status    = 'COMPLETED'
              AND to_tsvector('english', c.content) @@ plainto_tsquery('english', ?)
            ORDER BY ts_rank(to_tsvector('english', c.content),
                             plainto_tsquery('english', ?)) DESC
            LIMIT ?
            """;

        return jdbc.query(sql,
            (rs, rowNum) -> new ChunkResult(
                rs.getString("chunk_id"),
                rs.getString("document_id"),
                rs.getInt("chunk_index"),
                rs.getString("content"),
                rs.getObject("source_page") != null ? rs.getInt("source_page") : null,
                rs.getString("filename"),
                rs.getDouble("similarity_score"),
                0.0
            ),
            query, tenantId, query, query, limit
        );
    }

    // ── Reciprocal Rank Fusion ────────────────────────────────────────────────
    // score(chunk) = Σ  1 / (rank_in_list + k)
    //                lists
    //
    // Documents appearing in both lists score from both contributions.
    // A document ranked #1 in vector and #5 in keyword beats one ranked
    // #1 in only one list when k=60 (1/61 + 1/65 > 1/61 + 0).

    private List<ChunkResult> reciprocalRankFusion(
            List<ChunkResult> vectorResults,
            List<ChunkResult> keywordResults,
            int topK) {

        Map<String, Double>      rrfScores = new LinkedHashMap<>();
        Map<String, ChunkResult> chunkMap  = new LinkedHashMap<>();

        // Accumulate scores from vector list
        for (int rank = 0; rank < vectorResults.size(); rank++) {
            ChunkResult r = vectorResults.get(rank);
            rrfScores.merge(r.chunkId(), 1.0 / (rank + 1 + RRF_K), Double::sum);
            chunkMap.put(r.chunkId(), r);
        }

        // Accumulate scores from keyword list
        for (int rank = 0; rank < keywordResults.size(); rank++) {
            ChunkResult r = keywordResults.get(rank);
            rrfScores.merge(r.chunkId(), 1.0 / (rank + 1 + RRF_K), Double::sum);
            chunkMap.putIfAbsent(r.chunkId(), r);
        }

        // Sort by RRF score descending, return top-K with rrfScore populated
        return rrfScores.entrySet().stream()
            .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .limit(topK)
            .map(entry -> {
                ChunkResult original = chunkMap.get(entry.getKey());
                return new ChunkResult(
                    original.chunkId(),
                    original.documentId(),
                    original.chunkIndex(),
                    original.content(),
                    original.sourcePage(),
                    original.filename(),
                    original.similarityScore(),
                    entry.getValue()
                );
            })
            .toList();
    }

    private String toVectorString(float[] vector) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < vector.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(vector[i]);
        }
        sb.append(']');
        return sb.toString();
    }
}
