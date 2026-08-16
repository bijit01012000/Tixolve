package com.tixolve.ticket.dto.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.UUID;

/**
 * Consumer-side deserialization target for the chat.escalated Kafka topic
 * (produced by chat-service — schema owned there, mirrored here per CLAUDE.md §6).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ChatEscalatedPayload(
        UUID   conversationId,
        String tenantId,
        String userId,
        String summary,
        String suggestedPriority
) {}
