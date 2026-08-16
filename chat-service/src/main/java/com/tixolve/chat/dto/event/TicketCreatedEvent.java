package com.tixolve.chat.dto.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.UUID;

/**
 * Consumer-side deserialization target for the ticket.created Kafka topic
 * (produced by ticket-service). chat-service only acts when sourceConversationId
 * is non-null — i.e. the ticket originated from this service's own escalation.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record TicketCreatedEvent(
        UUID   ticketId,
        String tenantId,
        String userId,
        String subject,
        String priority,
        UUID   sourceConversationId
) {}
