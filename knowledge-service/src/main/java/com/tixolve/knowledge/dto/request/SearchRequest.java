package com.tixolve.knowledge.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record SearchRequest(
    @NotBlank String query,
    @Min(1) @Max(20) int topK
) {
    public SearchRequest {
        if (topK == 0) topK = 5;
    }
}
