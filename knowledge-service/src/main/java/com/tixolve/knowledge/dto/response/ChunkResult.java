package com.tixolve.knowledge.dto.response;

public record ChunkResult(
    String  chunkId,
    String  documentId,
    int     chunkIndex,
    String  content,
    Integer sourcePage,
    String  filename,
    double  similarityScore,
    double  rrfScore
) {}
