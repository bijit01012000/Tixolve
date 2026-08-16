package com.tixolve.chat.dto.response;

import com.tixolve.chat.entity.Conversation;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ConversationResponse(
    UUID               id,
    String             tenantId,
    String             userId,
    String             title,
    String             status,
    String             escalatedTicketId,
    Instant            createdAt,
    Instant            updatedAt,
    List<MessageResponse> messages   // null when listing, populated on GET /{id}
) {
    public static ConversationResponse from(Conversation c) {
        return new ConversationResponse(
            c.getId(), c.getTenantId(), c.getUserId(), c.getTitle(),
            c.getStatus().name(), c.getEscalatedTicketId(),
            c.getCreatedAt(), c.getUpdatedAt(), null
        );
    }

    public static ConversationResponse from(Conversation c, List<MessageResponse> messages) {
        return new ConversationResponse(
            c.getId(), c.getTenantId(), c.getUserId(), c.getTitle(),
            c.getStatus().name(), c.getEscalatedTicketId(),
            c.getCreatedAt(), c.getUpdatedAt(), messages
        );
    }
}
