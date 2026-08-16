-- ingestion_jobs — tracks the async pipeline execution for each document upload.
--
-- Separate from documents.status for granularity: the job tracks timing,
-- progress counters, and error details. documents.status is the summary view.

CREATE TABLE ingestion_jobs (
    id              UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id     UUID    NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    status          VARCHAR(30) NOT NULL DEFAULT 'QUEUED'
                        CHECK (status IN ('QUEUED', 'EXTRACTING', 'CHUNKING', 'EMBEDDING', 'COMPLETED', 'FAILED')),
    chunks_total    INT     NOT NULL DEFAULT 0,
    chunks_embedded INT     NOT NULL DEFAULT 0,
    error_message   TEXT,
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ingestion_jobs_document_id ON ingestion_jobs(document_id);
CREATE INDEX idx_ingestion_jobs_status      ON ingestion_jobs(status);
