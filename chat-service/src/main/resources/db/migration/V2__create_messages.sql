-- Messages table
-- Append-only log of all turns in a conversation.
-- source_chunks: JSONB array of chunk references used to ground the assistant reply.
-- These are the citation sources surfaced to the user as [Source N] inline chips.

CREATE TABLE messages (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID        NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role            VARCHAR(20) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
    content         TEXT        NOT NULL,
    source_chunks   JSONB,      -- [{chunkId, documentId, filename, chunkIndex}]
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_messages_conversation ON messages (conversation_id, created_at);
