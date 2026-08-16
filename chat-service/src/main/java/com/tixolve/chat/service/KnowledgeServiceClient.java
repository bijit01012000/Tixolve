package com.tixolve.chat.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

@Component
public class KnowledgeServiceClient {

    private static final Logger log = LoggerFactory.getLogger(KnowledgeServiceClient.class);

    private final RestClient restClient;
    private final int topK;

    public KnowledgeServiceClient(
            @Value("${app.knowledge-service.url}") String baseUrl,
            @Value("${app.knowledge-service.search-top-k:5}") int topK) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.topK       = topK;
    }

    // Called by ChatService to retrieve grounding context for the user's question.
    // Returns empty list on any failure — chat degrades gracefully to "I don't know"
    // rather than failing hard (a transient knowledge-service hiccup shouldn't 500 chat).
    public List<ChunkResult> search(String query, String tenantId) {
        try {
            SearchResponse response = restClient.post()
                .uri("/search")
                .header("Content-Type", "application/json")
                .header("X-Tenant-Id", tenantId)
                .header("X-User-Id",   "system")
                .header("X-User-Role", "ROLE_USER")
                .body(new SearchRequest(query, topK))
                .retrieve()
                .body(SearchResponse.class);
            return response != null ? response.results() : List.of();
        } catch (RestClientException e) {
            log.warn("Knowledge service search failed: {} — proceeding with empty context", e.getMessage());
            return List.of();
        }
    }

    // ── DTO records for JSON serialization (matches knowledge-service API shapes) ──

    record SearchRequest(String query, int topK) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    record SearchResponse(String query, int totalResults, List<ChunkResult> results) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ChunkResult(
        String chunkId,
        String documentId,
        int    chunkIndex,
        String content,
        Integer sourcePage,
        String filename,
        double similarityScore,
        double rrfScore
    ) {}
}
