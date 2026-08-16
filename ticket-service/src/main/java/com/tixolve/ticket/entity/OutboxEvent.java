package com.tixolve.ticket.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

/**
 * Outbox event — written in the same DB transaction as the business entity change.
 *
 * The background poller (OutboxEventPoller) reads unpublished events and
 * publishes them to Kafka, then sets published=true and publishedAt=now().
 *
 * INTERVIEW NOTE on at-least-once delivery:
 *   If the poller publishes to Kafka but crashes before marking published=true,
 *   it will republish the same event on the next poll cycle. This is intentional:
 *   at-least-once delivery. Kafka consumers must be idempotent to handle duplicates.
 *   In practice, Kafka's consumer group offset commit handles most deduplication.
 */
@Entity
@Table(name = "outbox_events")
public class OutboxEvent {

    @Id
    @Column(updatable = false, nullable = false)
    private UUID id = UUID.randomUUID();

    @Column(name = "aggregate_id",   nullable = false, length = 36)
    private String aggregateId;

    @Column(name = "aggregate_type", nullable = false, length = 50)
    private String aggregateType;

    @Column(name = "event_type",     nullable = false, length = 100)
    private String eventType;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload;

    @Column(nullable = false)
    private boolean published = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "published_at")
    private Instant publishedAt;

    protected OutboxEvent() {}

    public OutboxEvent(String aggregateId, String aggregateType, String eventType, String payload) {
        this.aggregateId   = aggregateId;
        this.aggregateType = aggregateType;
        this.eventType     = eventType;
        this.payload       = payload;
    }

    public UUID    getId()            { return id; }
    public String  getAggregateId()   { return aggregateId; }
    public String  getAggregateType() { return aggregateType; }
    public String  getEventType()     { return eventType; }
    public String  getPayload()       { return payload; }
    public boolean isPublished()      { return published; }
    public Instant getCreatedAt()     { return createdAt; }
    public Instant getPublishedAt()   { return publishedAt; }

    public void markPublished() {
        this.published   = true;
        this.publishedAt = Instant.now();
    }
}
