package com.tixolve.notification.dto.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.UUID;

@JsonIgnoreProperties(ignoreUnknown = true)
public record TicketCreatedEvent(
        UUID   ticketId,
        String tenantId,
        String userId,
        String subject,
        String priority,
        UUID   sourceConversationId
) {}
