package com.tixolve.notification.dto.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.UUID;

@JsonIgnoreProperties(ignoreUnknown = true)
public record TicketStatusChangedEvent(
        UUID   ticketId,
        String oldStatus,
        String newStatus,
        String changedBy,
        String tenantId,
        String creatorId
) {}
