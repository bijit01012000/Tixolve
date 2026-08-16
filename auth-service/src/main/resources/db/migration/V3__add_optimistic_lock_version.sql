-- =============================================================================
-- V3__add_optimistic_lock_version.sql
-- =============================================================================
-- Adds the Hibernate optimistic locking column to the users table.
--
-- DESIGN DECISION:
--   @Version on the JPA entity enables optimistic locking: Hibernate checks
--   this value on UPDATE and throws OptimisticLockException if another
--   transaction modified the row concurrently (version mismatch).
--   This is preferred over pessimistic locking (SELECT FOR UPDATE) for
--   rarely-contended entities like user profiles — lower overhead, scales
--   better under read-heavy workloads.
--
-- DEFAULT 0: Existing rows get version 0 (initial state, consistent with
--   what Hibernate sets on a newly persisted entity).
-- =============================================================================

ALTER TABLE users
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
