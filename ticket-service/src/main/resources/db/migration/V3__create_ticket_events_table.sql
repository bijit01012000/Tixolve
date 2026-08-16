-- =============================================================================
-- V3__create_ticket_events_table.sql
-- =============================================================================
-- Append-only audit log: every significant state change on a ticket is recorded.
-- This gives us a full history of who did what, and when.
--
-- DESIGN: Separate from outbox_events. The audit log is for querying history
-- ("show me all status changes for this ticket"). The outbox is for publishing
-- to Kafka (one-way, marked done). They serve different purposes.
-- =============================================================================

CREATE TABLE ticket_events (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id   UUID         NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    event_type  VARCHAR(50)  NOT NULL,   -- e.g. STATUS_CHANGED, ASSIGNED, ESCALATED
    changed_by  VARCHAR(36)  NOT NULL,   -- userId from X-User-Id header
    old_value   VARCHAR(255),            -- null for creation events
    new_value   VARCHAR(255),            -- null for deletion events
    occurred_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_ticket_events_ticket_id ON ticket_events(ticket_id, occurred_at DESC);

COMMENT ON TABLE  ticket_events IS 'Append-only audit log for ticket state changes.';
COMMENT ON COLUMN ticket_events.changed_by IS 'Keycloak user ID who made the change.';
