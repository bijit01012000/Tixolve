-- Conversations table
-- One conversation per user session. Supports multiple turns (messages).
-- Escalation links to ticket-service by ID reference (no FK across services).

CREATE TABLE conversations (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           VARCHAR(100) NOT NULL,
    user_id             VARCHAR(100) NOT NULL,
    title               VARCHAR(255),
    status              VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'
                        CHECK (status IN ('ACTIVE', 'ESCALATED', 'CLOSED')),
    escalated_ticket_id VARCHAR(100),           -- ticket-service ticket ID (loose ref)
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_conversations_tenant_user ON conversations (tenant_id, user_id);
CREATE INDEX idx_conversations_status      ON conversations (status);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_conversations_updated_at
    BEFORE UPDATE ON conversations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
