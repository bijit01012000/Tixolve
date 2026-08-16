-- =============================================================================
-- V1__create_tickets_table.sql
-- =============================================================================
-- DESIGN DECISIONS:
--
-- 1. Status/Priority as VARCHAR with CHECK constraints — easier to evolve than
--    PostgreSQL enums (ALTER TYPE ADD VALUE requires exclusive lock in PG < 12;
--    VARCHAR check constraint is added/dropped with a simple ALTER TABLE).
--
-- 2. creator_id / assignee_id as VARCHAR(36) — store the Keycloak/internal UUID
--    as a string, not a FK. Cross-service FKs violate service isolation: if
--    auth-service deletes a user, ticket-service shouldn't cascade-delete tickets.
--    Loose coupling via ID reference is the microservices pattern.
--
-- 3. conversation_id UUID (nullable) — set when a chat conversation escalates to
--    a ticket (Phase 6). NULL until then. No FK to chat-service (same reason as #2).
--
-- 4. version BIGINT — Hibernate optimistic locking. Prevents lost updates under
--    concurrent ticket modifications without pessimistic row locking.
-- =============================================================================

CREATE TABLE tickets (
    id              UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       VARCHAR(100) NOT NULL,
    creator_id      VARCHAR(36)  NOT NULL,
    assignee_id     VARCHAR(36),
    subject         VARCHAR(500) NOT NULL,
    description     TEXT,
    status          VARCHAR(20)  NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'ESCALATED')),
    priority        VARCHAR(10)  NOT NULL DEFAULT 'MEDIUM'
                    CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
    conversation_id UUID,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version         BIGINT       NOT NULL DEFAULT 0
);

-- Primary access pattern: all tickets for a tenant (with optional status filter)
CREATE INDEX idx_tickets_tenant_status   ON tickets(tenant_id, status);
CREATE INDEX idx_tickets_tenant_created  ON tickets(tenant_id, created_at DESC);

-- Agent view: tickets assigned to me
CREATE INDEX idx_tickets_assignee        ON tickets(assignee_id) WHERE assignee_id IS NOT NULL;

-- Escalation lookup: find ticket linked to a conversation
CREATE INDEX idx_tickets_conversation    ON tickets(conversation_id) WHERE conversation_id IS NOT NULL;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tickets_updated_at
    BEFORE UPDATE ON tickets
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE  tickets IS 'Support tickets. Creator is any authenticated user; assignee is an agent.';
COMMENT ON COLUMN tickets.creator_id     IS 'Keycloak user ID (X-User-Id header). Loose reference — no FK to auth-service.';
COMMENT ON COLUMN tickets.conversation_id IS 'Set by chat-service on escalation (Phase 6). Null for manually created tickets.';
