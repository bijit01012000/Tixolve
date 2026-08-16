package com.tixolve.knowledge.dto.response;

import com.tixolve.knowledge.entity.Document;
import java.time.Instant;
import java.util.UUID;

public record DocumentResponse(
    UUID    id,
    String  tenantId,
    String  filename,
    String  contentType,
    Long    fileSize,
    String  status,
    int     chunkCount,
    String  errorMessage,
    String  uploadedBy,
    Instant createdAt,
    Instant updatedAt
) {
    public static DocumentResponse from(Document doc) {
        return new DocumentResponse(
            doc.getId(),
            doc.getTenantId(),
            doc.getFilename(),
            doc.getContentType(),
            doc.getFileSize(),
            doc.getStatus().name(),
            doc.getChunkCount(),
            doc.getErrorMessage(),
            doc.getUploadedBy(),
            doc.getCreatedAt(),
            doc.getUpdatedAt()
        );
    }
}
