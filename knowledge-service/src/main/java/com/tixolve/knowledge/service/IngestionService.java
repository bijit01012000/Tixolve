package com.tixolve.knowledge.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.knowledge.entity.*;
import com.tixolve.knowledge.entity.enums.DocumentStatus;
import com.tixolve.knowledge.entity.enums.JobStatus;
import com.tixolve.knowledge.repository.*;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.apache.tika.Tika;
import org.apache.tika.metadata.Metadata;
import org.apache.tika.parser.AutoDetectParser;
import org.apache.tika.parser.ParseContext;
import org.apache.tika.sax.BodyContentHandler;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.embedding.EmbeddingModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.io.InputStream;
import java.time.Instant;
import java.util.*;

@Service
public class IngestionService {

    private static final Logger log = LoggerFactory.getLogger(IngestionService.class);

    private final DocumentRepository     documentRepository;
    private final DocumentChunkRepository chunkRepository;
    private final IngestionJobRepository jobRepository;
    private final OutboxEventRepository  outboxRepository;
    private final S3StorageService       s3;
    private final EmbeddingModel         embeddingModel;
    private final JdbcTemplate           jdbc;
    private final ObjectMapper           objectMapper;
    private final TransactionTemplate    txTemplate;
    private final Timer                  embeddingTimer;

    @Value("${app.ingestion.chunk-size:2000}")   private int chunkSize;
    @Value("${app.ingestion.chunk-overlap:200}")  private int chunkOverlap;

    public IngestionService(DocumentRepository documentRepository,
                            DocumentChunkRepository chunkRepository,
                            IngestionJobRepository jobRepository,
                            OutboxEventRepository outboxRepository,
                            S3StorageService s3,
                            EmbeddingModel embeddingModel,
                            JdbcTemplate jdbc,
                            ObjectMapper objectMapper,
                            PlatformTransactionManager transactionManager,
                            MeterRegistry meterRegistry) {
        this.documentRepository = documentRepository;
        this.chunkRepository    = chunkRepository;
        this.jobRepository      = jobRepository;
        this.outboxRepository   = outboxRepository;
        this.s3                 = s3;
        this.embeddingModel     = embeddingModel;
        this.jdbc               = jdbc;
        this.objectMapper       = objectMapper;
        this.txTemplate         = new TransactionTemplate(transactionManager);
        this.embeddingTimer     = Timer.builder("knowledge.embedding.duration")
            .description("Time to embed a single chunk via the EmbeddingModel")
            .register(meterRegistry);
    }

    // ── Entry point: called from DocumentService after upload ────────────────
    // @Async runs this in the ingestionExecutor thread pool — the HTTP response
    // returns immediately with PENDING status; ingestion happens in the background.

    @Async("ingestionExecutor")
    public void ingest(UUID documentId) {
        log.info("Starting ingestion for document {}", documentId);

        Document    doc = documentRepository.findById(documentId)
            .orElseThrow(() -> new RuntimeException("Document not found: " + documentId));
        IngestionJob job = jobRepository.findTopByDocumentIdOrderByCreatedAtDesc(documentId)
            .orElseThrow(() -> new RuntimeException("Ingestion job not found for document: " + documentId));

        try {
            // ── Step 1: Update status ─────────────────────────────────────────
            job.markStarted();
            doc.setStatus(DocumentStatus.PROCESSING);
            doc.setUpdatedAt(Instant.now());
            job = jobRepository.save(job);
            doc = documentRepository.save(doc);  // capture: @Version increments here

            // ── Step 2: Extract text from S3 via Apache Tika ─────────────────
            job.setStatus(JobStatus.EXTRACTING);
            job = jobRepository.save(job);

            String text = extractText(doc.getS3Key());
            log.info("Extracted {} chars from document {}", text.length(), documentId);

            if (text.isBlank()) {
                throw new IllegalStateException(
                    "No readable text found. Scanned PDFs need OCR before they can be uploaded.");
            }

            // ── Step 3: Chunk ─────────────────────────────────────────────────
            job.setStatus(JobStatus.CHUNKING);
            job = jobRepository.save(job);

            List<String> chunks = chunk(text);
            log.info("Chunked document {} into {} chunks", documentId, chunks.size());
            job.setChunksTotal(chunks.size());
            job = jobRepository.save(job);

            // ── Step 4: Embed each chunk and persist ──────────────────────────
            job.setStatus(JobStatus.EMBEDDING);
            job = jobRepository.save(job);

            persistChunksAndEmbeddings(documentId, chunks);

            int embeddedCount = chunks.size();
            job.setChunksEmbedded(embeddedCount);

            // ── Step 5: Mark completed + emit outbox event ────────────────────
            completeIngestion(doc, job, embeddedCount);

            log.info("Ingestion completed for document {} — {} chunks embedded", documentId, embeddedCount);

        } catch (Exception e) {
            log.error("Ingestion failed for document {}: {}", documentId, e.getMessage(), e);
            failIngestion(doc, job, e.getMessage());
        }
    }

    // ── Text extraction ───────────────────────────────────────────────────────

    private String extractText(String s3Key) throws Exception {
        try (InputStream in = s3.download(s3Key)) {
            var handler  = new BodyContentHandler(-1);   // -1 = no content limit
            var metadata = new Metadata();
            var parser   = new AutoDetectParser();
            var context  = new ParseContext();
            parser.parse(in, handler, metadata, context);
            return handler.toString().trim();
        }
    }

    // ── Fixed-size chunking with overlap ─────────────────────────────────────
    // ~500 tokens (≈ 2000 chars at 4 chars/token average)
    // 50-token overlap (≈ 200 chars) preserves context at chunk boundaries.
    //
    // INTERVIEW NOTE: More sophisticated approaches (semantic chunking via
    // sentence boundaries, recursive character splitting) give better retrieval
    // quality but add complexity. Fixed-size is defensible for MVP and the
    // hybrid search + RRF compensates for some boundary split issues.

    List<String> chunk(String text) {
        List<String> result = new ArrayList<>();
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + chunkSize, text.length());
            // Try to break at a sentence boundary rather than mid-word
            if (end < text.length()) {
                int lastPeriod  = text.lastIndexOf('.', end);
                int lastNewline = text.lastIndexOf('\n', end);
                int boundary    = Math.max(lastPeriod, lastNewline);
                if (boundary > start + (chunkSize / 2)) {
                    end = boundary + 1;
                }
            }
            String chunk = text.substring(start, end).strip();
            if (!chunk.isEmpty()) result.add(chunk);

            // Advance by (chunkSize - chunkOverlap). If nextStart would not
            // move forward (text shorter than one overlap window), we're done.
            int nextStart = end - chunkOverlap;
            if (nextStart <= start) break;
            start = nextStart;
        }
        return result;
    }

    // ── Persist chunks + embeddings ────────────────────────────────────────────
    // Uses raw JDBC for vector INSERT — JPA doesn't understand vector(768) type.
    // Chunks use JPA; embeddings use JdbcTemplate with pgvector casting.
    //
    // Embedding is done outside the transaction (each embed call hits Ollama)
    // to avoid holding a DB connection open during slow inference. The chunk row
    // and embedding row are written together in a short per-chunk transaction.

    private void persistChunksAndEmbeddings(UUID documentId, List<String> chunks) {
        // Clear existing chunks first — requires a transaction (@Modifying query)
        txTemplate.execute(status -> {
            chunkRepository.deleteByDocumentId(documentId);
            return null;
        });

        for (int i = 0; i < chunks.size(); i++) {
            final String  content    = chunks.get(i);
            final int     chunkIndex = i;

            // Embedding outside transaction — Ollama call can be slow
            float[] vector    = embeddingTimer.record(() -> embeddingModel.embed(content));
            String  vectorStr = toVectorString(vector);

            // Write chunk + embedding in a single short transaction.
            // saveAndFlush forces the chunk INSERT before the JDBC embedding
            // insert fires — necessary because the embedding table has a FK on chunk_id.
            txTemplate.execute(status -> {
                DocumentChunk chunk = new DocumentChunk(
                    documentId, chunkIndex, content, null, estimateTokens(content)
                );
                chunk = chunkRepository.saveAndFlush(chunk);

                jdbc.update(
                    "INSERT INTO chunk_embeddings (chunk_id, embedding, model) " +
                    "VALUES (?, ?::vector, ?) " +
                    "ON CONFLICT (chunk_id) DO UPDATE SET embedding = EXCLUDED.embedding",
                    chunk.getId(), vectorStr, "nomic-embed-text"
                );
                return null;
            });
        }
    }

    // ── Transactional completion: mark complete + write outbox ────────────────
    // Both writes in one transaction — outbox pattern ensures the event is
    // never lost even if Kafka is down when the job completes.
    //
    // TransactionTemplate, not @Transactional: these are called from ingest() in
    // the same class, so the call bypasses the Spring proxy and the annotation
    // would be silently ignored.

    private void completeIngestion(Document doc, IngestionJob job, int chunkCount) {
        txTemplate.executeWithoutResult(status -> {
        job.markCompleted(chunkCount);
        jobRepository.save(job);

        doc.setStatus(DocumentStatus.COMPLETED);
        doc.setChunkCount(chunkCount);
        doc.setUpdatedAt(Instant.now());
        documentRepository.save(doc);

        var payload = buildPayload(doc.getId(), doc.getTenantId(), chunkCount);
        outboxRepository.save(new OutboxEvent(
            doc.getId().toString(), "Document", "document.ingested", payload
        ));
        });
    }

    private void failIngestion(Document doc, IngestionJob job, String errorMessage) {
        txTemplate.executeWithoutResult(status -> {
        job.markFailed(errorMessage);
        jobRepository.save(job);

        doc.setStatus(DocumentStatus.FAILED);
        doc.setErrorMessage(errorMessage);
        doc.setUpdatedAt(Instant.now());
        documentRepository.save(doc);
        });
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private String toVectorString(float[] vector) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < vector.length; i++) {
            if (i > 0) sb.append(',');
            sb.append(vector[i]);
        }
        sb.append(']');
        return sb.toString();
    }

    private int estimateTokens(String text) {
        return text.length() / 4;  // rough estimate: 4 chars per token
    }

    private String buildPayload(UUID documentId, String tenantId, int chunkCount) {
        try {
            return objectMapper.writeValueAsString(Map.of(
                "documentId", documentId.toString(),
                "tenantId",   tenantId,
                "chunkCount", chunkCount
            ));
        } catch (Exception e) {
            return "{}";
        }
    }
}
