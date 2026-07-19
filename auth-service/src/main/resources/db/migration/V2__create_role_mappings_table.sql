-- =============================================================================
-- V2__create_role_mappings_table.sql
-- =============================================================================
-- Role mappings: which app roles a user has within a tenant.
--
-- DESIGN DECISIONS:
--
-- 1. Why a separate table and not just a column on users?
--    A user could in theory have multiple roles (AGENT + USER) or different
--    roles in different tenants (ADMIN in tenant-A, USER in tenant-B).
--    A separate table models this cleanly without denormalization.
--
-- 2. Why store roles here AND in Keycloak?
--    Keycloak is the source of truth for authentication (is this token valid?).
--    App-level authorization (what can this user do in this context?) lives here.
--    The gateway reads Keycloak roles from the JWT for routing/initial auth.
--    The services read from this table for fine-grained permission checks.
--    In practice for MVP they are kept in sync; this table is the authoritative
--    source for @PreAuthorize checks in downstream services.
--
-- 3. UNIQUE (user_id, tenant_id, role) — prevents duplicate role grants.
--
-- 4. granted_by — nullable because system-assigned roles (initial seed) have
--    no human granter. When an admin grants a role, their user ID is recorded.
-- =============================================================================

CREATE TABLE role_mappings (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id   VARCHAR(100) NOT NULL,
    role        VARCHAR(50) NOT NULL,   -- ROLE_USER | ROLE_AGENT | ROLE_ADMIN
    granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    granted_by  UUID        REFERENCES users(id) ON DELETE SET NULL  -- nullable: system grants
);

-- Prevent duplicate role grants for the same user + tenant
CREATE UNIQUE INDEX uidx_role_mappings_user_tenant_role
    ON role_mappings(user_id, tenant_id, role);

-- Fast lookups: what roles does user X have in tenant Y?
CREATE INDEX idx_role_mappings_user_tenant
    ON role_mappings(user_id, tenant_id);

COMMENT ON TABLE  role_mappings IS 'App-level role grants. Source of truth for @PreAuthorize checks.';
COMMENT ON COLUMN role_mappings.role IS 'One of: ROLE_USER, ROLE_AGENT, ROLE_ADMIN — matches Spring Security GrantedAuthority naming.';
COMMENT ON COLUMN role_mappings.granted_by IS 'Admin who granted the role. NULL for system-assigned roles.';
