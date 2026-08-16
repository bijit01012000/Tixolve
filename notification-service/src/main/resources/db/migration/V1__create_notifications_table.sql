-- =============================================================================
-- V1__create_notifications_table.sql
-- =============================================================================
-- In-app notifications: ticket assigned/status-changed/chat-escalated.
-- notification-service has no inbound REST API (CLAUDE.md §4) — rows here are
-- written only by Kafka consumers, and delivered to the frontend over
-- WebSocket/STOMP. The table is the durable record; the WebSocket push is
-- best-effort real-time delivery on top of it.
-- =============================================================================

CREATE TABLE notifications (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id         VARCHAR(100) NOT NULL,
    user_id           VARCHAR(36)  NOT NULL,   -- recipient
    type              VARCHAR(50)  NOT NULL,   -- TICKET_CREATED | TICKET_STATUS_CHANGED
    message           TEXT         NOT NULL,
    related_entity_id VARCHAR(36),             -- ticketId, for frontend deep-linking
    read              BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, created_at DESC) WHERE read = FALSE;

COMMENT ON TABLE notifications IS 'Durable record of in-app notifications, pushed to the frontend over WebSocket/STOMP.';
