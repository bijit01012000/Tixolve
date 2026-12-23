package com.tixolve.chat.dto.response;

import com.tixolve.chat.entity.Message;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MessageResponse(
    UUID               id,
    UUID               conversationId,
    String             role,
    String             content,
    List<CitationRef>  citations,
    Instant            createdAt
) {
    public record CitationRef(
        String chunkId,
        String documentId,
        String filename,
        int    chunkIndex,
        String snippet
    ) {}

    public static MessageResponse from(Message m) {
        List<CitationRef> citations = m.getSourceChunks() == null ? List.of() :
            m.getSourceChunks().stream()
                .map(c -> new CitationRef(c.chunkId(), c.documentId(), c.filename(), c.chunkIndex(), c.snippet()))
                .toList();
        return new MessageResponse(
            m.getId(), m.getConversationId(), m.getRole().name(),
            m.getContent(), citations, m.getCreatedAt()
        );
    }
}
