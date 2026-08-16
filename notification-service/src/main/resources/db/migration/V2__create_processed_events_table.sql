-- =============================================================================
-- V2__create_processed_events_table.sql
-- =============================================================================
-- IDEMPOTENT CONSUMER PATTERN — solves at-least-once Kafka delivery.
--
-- Each producer's OutboxEventPoller carries the outbox event's own UUID as a
-- Kafka header ("eventId"). Before creating a notification, this service
-- inserts that ID here in the SAME transaction as the notification write.
-- The primary key enforces uniqueness: a redelivered event fails the insert
-- and the consumer treats it as already-processed — a clean no-op, not an error.
--
-- INTERVIEW NOTE: this is the generic version of the same idempotency problem
-- ticket-service solves domain-specifically (findByConversationId) for
-- chat.escalated. A processed_events table is the right tool when there's no
-- natural "only one of these per X" invariant to lean on.
-- =============================================================================

CREATE TABLE processed_events (
    event_id     UUID        PRIMARY KEY,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE processed_events IS 'Dedup ledger for idempotent Kafka consumption — one row per successfully processed outbox event UUID.';
