package com.tixolve.ticket.dto.event;

import com.tixolve.ticket.entity.enums.Priority;

import java.util.UUID;

/**
 * Outbox payload for the ticket.created Kafka topic. Core fields match the
 * minimum schema in CLAUDE.md §6; sourceConversationId is an additive field
 * (null for manually created tickets) that lets chat-service — a documented
 * consumer of this topic — link the ticket back to the conversation it
 * escalated from without a second round-trip call.
 */
public record TicketCreatedPayload(
        UUID     ticketId,
        String   tenantId,
        String   userId,
        String   subject,
        Priority priority,
        UUID     sourceConversationId
) {}
