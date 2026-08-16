-- outbox_events — reliable event delivery to Kafka via the outbox pattern.
-- Identical structure to ticket-service's outbox_events — same interview point:
-- the dual-write problem is solved by writing business change + event in one @Transactional block.

CREATE TABLE outbox_events (
    id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_id   VARCHAR(36) NOT NULL,
    aggregate_type VARCHAR(50) NOT NULL,
    event_type     VARCHAR(100) NOT NULL,
    payload        TEXT        NOT NULL,   -- JSON
    published      BOOLEAN     NOT NULL DEFAULT FALSE,
    published_at   TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partial index: only unpublished events — keeps the polling query fast
-- even when the table has millions of published (historical) rows.
CREATE INDEX idx_outbox_unpublished
    ON outbox_events(created_at ASC)
    WHERE published = FALSE;
