package com.tixolve.notification.entity;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

/** Dedup ledger row — see V2 migration comment for the full idempotency rationale. */
@Entity
@Table(name = "processed_events")
public class ProcessedEvent {

    @Id
    @Column(name = "event_id", updatable = false, nullable = false)
    private UUID eventId;

    @Column(name = "processed_at", nullable = false, updatable = false)
    private Instant processedAt;

    @PrePersist
    protected void onCreate() {
        this.processedAt = Instant.now();
    }

    protected ProcessedEvent() {}

    public ProcessedEvent(UUID eventId) {
        this.eventId = eventId;
    }

    public UUID    getEventId()     { return eventId; }
    public Instant getProcessedAt() { return processedAt; }
}
