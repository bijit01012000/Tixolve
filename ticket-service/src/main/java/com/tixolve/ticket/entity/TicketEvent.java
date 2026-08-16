package com.tixolve.ticket.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/** Append-only audit record for ticket state changes. */
@Entity
@Table(
    name = "ticket_events",
    indexes = { @Index(name = "idx_ticket_events_ticket_id", columnList = "ticket_id, occurred_at") }
)
public class TicketEvent {

    @Id
    @Column(updatable = false, nullable = false)
    private UUID id = UUID.randomUUID();

    @Column(name = "ticket_id", nullable = false, updatable = false)
    private UUID ticketId;

    @Column(name = "event_type", nullable = false, length = 50)
    private String eventType;

    @Column(name = "changed_by", nullable = false, length = 36)
    private String changedBy;

    @Column(name = "old_value", length = 255)
    private String oldValue;

    @Column(name = "new_value", length = 255)
    private String newValue;

    @Column(name = "occurred_at", nullable = false, updatable = false)
    private Instant occurredAt = Instant.now();

    protected TicketEvent() {}

    public TicketEvent(UUID ticketId, String eventType, String changedBy, String oldValue, String newValue) {
        this.ticketId   = ticketId;
        this.eventType  = eventType;
        this.changedBy  = changedBy;
        this.oldValue   = oldValue;
        this.newValue   = newValue;
    }

    public UUID    getId()         { return id; }
    public UUID    getTicketId()   { return ticketId; }
    public String  getEventType()  { return eventType; }
    public String  getChangedBy()  { return changedBy; }
    public String  getOldValue()   { return oldValue; }
    public String  getNewValue()   { return newValue; }
    public Instant getOccurredAt() { return occurredAt; }
}
