package com.tixolve.knowledge.controller;

import com.tixolve.knowledge.dto.request.SearchRequest;
import com.tixolve.knowledge.dto.response.ChunkResult;
import com.tixolve.knowledge.dto.response.SearchResponse;
import com.tixolve.knowledge.service.SearchService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/search")
@Tag(name = "Search", description = "Hybrid vector + keyword search over the knowledge base")
public class SearchController {

    private final SearchService searchService;

    public SearchController(SearchService searchService) {
        this.searchService = searchService;
    }

    @PostMapping
    @Operation(summary = "Hybrid search — vector cosine similarity + BM25 keyword, merged via RRF")
    public SearchResponse search(
            @RequestBody @Valid SearchRequest searchRequest,
            HttpServletRequest request) {
        String tenantId = request.getHeader("X-Tenant-Id");
        List<ChunkResult> results = searchService.search(
            searchRequest.query(), tenantId, searchRequest.topK()
        );
        return new SearchResponse(searchRequest.query(), results.size(), results);
    }
}
