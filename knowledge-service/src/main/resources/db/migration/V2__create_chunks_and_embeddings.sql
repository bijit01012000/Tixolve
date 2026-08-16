-- document_chunks — the text segments produced by the chunking pipeline.
-- Stored separately from embeddings: text is human-readable and queryable
-- via full-text search; vectors are only useful via pgvector operations.

CREATE TABLE document_chunks (
    id            UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id   UUID    NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index   INT     NOT NULL,        -- 0-based position in the document
    content       TEXT    NOT NULL,        -- raw extracted text for this chunk
    source_page   INT,                     -- PDF page number (1-based), null if unknown
    token_estimate INT,                    -- approximate token count for the chunk
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (document_id, chunk_index)
);

CREATE INDEX idx_chunks_document_id ON document_chunks(document_id);

-- tsvector index for full-text search — used in hybrid search
-- GIN index is optimal for full-text search (handles multi-word queries efficiently)
CREATE INDEX idx_chunks_fts ON document_chunks
    USING GIN (to_tsvector('english', content));


-- chunk_embeddings — vector representations for semantic similarity search.
--
-- INTERVIEW NOTE: embeddings are in a separate table because:
--   1. Different access pattern: never read with SELECT *, only via <=> operator
--   2. Re-embedding with a different model means updating this table only —
--      the text in document_chunks is unchanged
--   3. Allows future multi-model support (one chunk, multiple embeddings)
--
-- The vector(768) type is provided by the pgvector extension, enabled on this
-- database by the init script. 768 dimensions matches nomic-embed-text (Ollama).
-- To switch to OpenAI text-embedding-ada-002: change to vector(1536) via migration.

CREATE TABLE chunk_embeddings (
    chunk_id      UUID    PRIMARY KEY REFERENCES document_chunks(id) ON DELETE CASCADE,
    embedding     vector(768) NOT NULL,
    model         VARCHAR(100) NOT NULL DEFAULT 'nomic-embed-text',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW index for approximate nearest-neighbor search.
-- INTERVIEW NOTE: HNSW (Hierarchical Navigable Small Worlds) gives O(log n)
-- query time vs. exact search's O(n). Parameters:
--   m=16     → connections per node in the graph (higher = better recall, more memory)
--   ef_construction=64 → build-time beam width (higher = better index quality, slower build)
-- Alternative: IVFFlat (inverted file) — faster to build, slightly lower recall.
-- We use HNSW because it doesn't require a VACUUM before querying and scales better.
CREATE INDEX idx_embeddings_hnsw ON chunk_embeddings
    USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);
