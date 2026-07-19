-- =============================================================================
-- V1__create_users_table.sql
-- =============================================================================
-- Creates the users table for auth-service.
--
-- DESIGN DECISIONS:
--
-- 1. keycloak_id (VARCHAR 36) — The Keycloak user UUID, used as the stable
--    external identifier. This is what appears in the JWT `sub` claim.
--    We don't use keycloak_id as our primary key because:
--    a) Our internal ID (UUID) is stable even if we migrate to a different IdP
--    b) Keycloak UUIDs are formatted strings; a proper UUID column is more
--       efficient for indexing and JOIN operations
--
-- 2. tenant_id — Stored on the user record for fast filtering. Also appears
--    in the JWT so we can compare/validate. Logical multi-tenancy: all tenants
--    share this table, filtered by tenant_id on every query.
--
-- 3. TIMESTAMPTZ (timezone-aware) — ALWAYS use TIMESTAMPTZ in PostgreSQL,
--    never TIMESTAMP. TIMESTAMP silently drops timezone info which causes
--    subtle bugs when your app servers and DB are in different timezones.
--
-- 4. updated_at — Maintained via the trigger below (V1 also creates the trigger
--    function). This is more reliable than relying on the ORM to set it.
-- =============================================================================

CREATE TABLE users (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    keycloak_id  VARCHAR(36) UNIQUE NOT NULL,  -- JWT sub claim; stable Keycloak UUID
    tenant_id    VARCHAR(100) NOT NULL,
    email        VARCHAR(255) UNIQUE NOT NULL,
    display_name VARCHAR(255),
    is_active    BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for the most common query patterns
CREATE INDEX idx_users_keycloak_id ON users(keycloak_id);
CREATE INDEX idx_users_tenant_id   ON users(tenant_id);
CREATE INDEX idx_users_email       ON users(email);

-- Composite index for the common pattern: find active users for a tenant
CREATE INDEX idx_users_tenant_active ON users(tenant_id, is_active) WHERE is_active = TRUE;

-- =============================================================================
-- Auto-update updated_at on every row modification
-- Defining the trigger function once here; all tables that need it will reuse it.
-- =============================================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE  users IS 'App-level user profiles. Keycloak handles authentication; this table owns business metadata.';
COMMENT ON COLUMN users.keycloak_id IS 'Keycloak subject (sub) claim. Used to correlate JWT to local user record.';
COMMENT ON COLUMN users.tenant_id   IS 'Logical tenant. Mirrors the tenant_id JWT claim for fast local filtering.';
