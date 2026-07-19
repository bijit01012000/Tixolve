package com.tixolve.auth.repository;

import com.tixolve.auth.entity.AppRole;
import com.tixolve.auth.entity.RoleMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Spring Data JPA repository for {@link RoleMapping} entities.
 */
public interface RoleMappingRepository extends JpaRepository<RoleMapping, UUID> {

    /**
     * Find all role mappings for a user within a tenant.
     * Used when building the user's permission set.
     */
    List<RoleMapping> findByUserIdAndTenantId(UUID userId, String tenantId);

    /**
     * Find a specific role grant — used for idempotent role assignment
     * (don't grant if already exists).
     */
    Optional<RoleMapping> findByUserIdAndTenantIdAndRole(UUID userId, String tenantId, AppRole role);

    /**
     * Check if a specific role grant exists — lighter than loading the full entity.
     */
    boolean existsByUserIdAndTenantIdAndRole(UUID userId, String tenantId, AppRole role);

    /**
     * Remove all roles for a user in a tenant — used when deactivating a user
     * or migrating them to a different tenant.
     */
    void deleteByUserIdAndTenantId(UUID userId, String tenantId);
}
