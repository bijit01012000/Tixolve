-- Outbox table for chat.escalated events
-- Written atomically with the conversation status update (ESCALATED).
-- Polled every 5s by OutboxEventPoller; will be published to Kafka in Phase 6.

CREATE TABLE outbox_events (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_id VARCHAR(100) NOT NULL,
    aggregate_type VARCHAR(50) NOT NULL,
    event_type   VARCHAR(100) NOT NULL,
    payload      TEXT        NOT NULL,
    published    BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial index — only unpublished rows are polled; published rows are never re-read.
CREATE INDEX idx_outbox_unpublished ON outbox_events (created_at)
    WHERE published = FALSE;
