package com.tixolve.ticket.dto.response;

import com.tixolve.ticket.entity.TicketEvent;

import java.time.Instant;
import java.util.UUID;

public record TicketEventResponse(
        UUID    id,
        String  eventType,
        String  changedBy,
        String  oldValue,
        String  newValue,
        Instant occurredAt
) {
    public static TicketEventResponse from(TicketEvent e) {
        return new TicketEventResponse(
                e.getId(), e.getEventType(), e.getChangedBy(), e.getOldValue(), e.getNewValue(), e.getOccurredAt());
    }
}
