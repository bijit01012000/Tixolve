package com.tixolve.knowledge.dto.response;

import java.util.List;

public record SearchResponse(
    String          query,
    int             totalResults,
    List<ChunkResult> results
) {}
