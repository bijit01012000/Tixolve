package com.tixolve.ticket.dto.event;

import com.tixolve.ticket.entity.enums.TicketStatus;

import java.util.UUID;

/**
 * Outbox payload for the ticket.status-changed Kafka topic. Core fields match
 * the minimum schema in CLAUDE.md §6; tenantId and creatorId are additive —
 * the base schema has no way to know who to notify or which tenant they're
 * in, and notification-service (a documented consumer) needs both to route
 * and persist the push. Without them, notification-service would need a
 * synchronous REST call back to ticket-service, which defeats the point of
 * keeping it a pure Kafka consumer.
 */
public record TicketStatusChangedPayload(
        UUID         ticketId,
        TicketStatus oldStatus,
        TicketStatus newStatus,
        String       changedBy,
        String       tenantId,
        String       creatorId
) {}
