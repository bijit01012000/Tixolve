package com.tixolve.knowledge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "outbox_events")
public class OutboxEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "aggregate_id",   nullable = false) private String  aggregateId;
    @Column(name = "aggregate_type", nullable = false) private String  aggregateType;
    @Column(name = "event_type",     nullable = false) private String  eventType;
    @Column(nullable = false, columnDefinition = "TEXT") private String payload;
    @Column(nullable = false) private boolean published = false;
    @Column(name = "published_at")   private Instant publishedAt;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public OutboxEvent() {}

    public OutboxEvent(String aggregateId, String aggregateType,
                       String eventType, String payload) {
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
    public Instant getPublishedAt()   { return publishedAt; }
    public Instant getCreatedAt()     { return createdAt; }

    public void markPublished() {
        this.published   = true;
        this.publishedAt = Instant.now();
    }
}
