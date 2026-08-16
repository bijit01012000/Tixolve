-- =============================================================================
-- V2__create_outbox_events_table.sql
-- =============================================================================
-- OUTBOX PATTERN — solves the dual-write problem.
--
-- THE PROBLEM: After saving a ticket, we want to publish a Kafka event.
-- Naive approach: save ticket → publish to Kafka. If the service crashes
-- between the two steps, the event is lost (ticket saved, event not published).
-- The reverse order has the same problem in reverse.
--
-- THE SOLUTION: Save the ticket AND the outbox event in ONE TRANSACTION.
-- A separate background poller (OutboxEventPoller) reads unpublished events
-- and publishes them to Kafka, then marks them as published.
--
-- RESULT: Either both the ticket and the event are saved, or neither is.
-- The poller is idempotent — if it fails, it retries from the last unpublished event.
--
-- INTERVIEW NOTE: This is one of the most important patterns in event-driven
-- microservices. The interviewer follow-up is usually "what if the poller fails
-- after publishing but before marking as published?" — answer: at-least-once
-- delivery. Consumers must be idempotent. Kafka's consumer group offsets handle
-- the deduplication in practice.
-- =============================================================================

CREATE TABLE outbox_events (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_id    VARCHAR(36)  NOT NULL,   -- ticketId
    aggregate_type  VARCHAR(50)  NOT NULL,   -- "Ticket"
    event_type      VARCHAR(100) NOT NULL,   -- "ticket.created" | "ticket.status-changed"
    payload         TEXT         NOT NULL,   -- JSON — matches Kafka message schema from CLAUDE.md §6
    published       BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    published_at    TIMESTAMPTZ              -- null until published
);

-- Partial index: the poller only needs unpublished events, ordered by creation time
-- for FIFO delivery guarantees. This index is tiny once events are published.
CREATE INDEX idx_outbox_unpublished ON outbox_events(created_at ASC) WHERE published = FALSE;

COMMENT ON TABLE outbox_events IS 'Transactional outbox for reliable Kafka event delivery. Written in same TX as business entity.';
