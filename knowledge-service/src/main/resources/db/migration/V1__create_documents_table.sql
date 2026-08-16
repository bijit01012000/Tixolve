-- Documents table — tracks every uploaded file and its ingestion status.
--
-- INTERVIEW NOTE: status uses VARCHAR + CHECK (not PG enum) for the same
-- reason as ticket-service: ALTER TYPE ADD VALUE can't run in a transaction.
-- Adding 'REINGESTING' later is a transactional ALTER TABLE, not a migration risk.

CREATE TABLE documents (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   VARCHAR(36)  NOT NULL,
    filename    VARCHAR(500) NOT NULL,
    content_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
    file_size   BIGINT,
    s3_key      VARCHAR(1000) NOT NULL UNIQUE,
    status      VARCHAR(30)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
    chunk_count INT          NOT NULL DEFAULT 0,
    error_message TEXT,
    uploaded_by VARCHAR(36)  NOT NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    version     BIGINT       NOT NULL DEFAULT 0
);

CREATE INDEX idx_documents_tenant_id    ON documents(tenant_id);
CREATE INDEX idx_documents_status       ON documents(status);
CREATE INDEX idx_documents_tenant_status ON documents(tenant_id, status);

-- Auto-update updated_at on every row change
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER documents_updated_at
    BEFORE UPDATE ON documents
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();
