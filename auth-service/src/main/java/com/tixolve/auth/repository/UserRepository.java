package com.tixolve.auth.repository;

import com.tixolve.auth.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Spring Data JPA repository for {@link User} entities.
 *
 * <p>Spring Data generates SQL implementations for all these methods at startup.
 * We write JPQL only when a derived query would be less readable than explicit
 * JPQL (e.g., the fetch join below to avoid N+1).
 *
 * <p><b>INTERVIEW NOTE — N+1 problem:</b>
 * {@link User} has a lazy {@code roleMappings} collection. If you load 50 users
 * and then access {@code user.getRoleMappings()} in a loop, Hibernate fires
 * 50 additional SELECT statements (the N+1 problem). The
 * {@code findByIdWithRoles} method uses a JOIN FETCH to load user + roles
 * in a single query when you know you'll need both.
 */
public interface UserRepository extends JpaRepository<User, UUID> {

    /**
     * Find by Keycloak subject ID — the JWT {@code sub} claim.
     * Used on every authenticated request to look up the local user record.
     */
    Optional<User> findByKeycloakId(String keycloakId);

    /**
     * Find by email — used for lookups and duplicate-check on user creation.
     */
    Optional<User> findByEmail(String email);

    /**
     * Find all active users within a tenant — used by admin endpoints.
     */
    List<User> findByTenantIdAndActiveTrue(String tenantId);

    /**
     * Fetch a user WITH their role mappings in a single SQL query.
     * The JOIN FETCH prevents the N+1 problem when you need both.
     *
     * <p>Without this, accessing {@code user.getRoleMappings()} would trigger
     * a second SELECT. Prefer this method when roles are needed.
     */
    @Query("""
            SELECT u FROM User u
            LEFT JOIN FETCH u.roleMappings rm
            WHERE u.id = :userId
            """)
    Optional<User> findByIdWithRoles(@Param("userId") UUID userId);

    /**
     * Check if a user exists by Keycloak ID — used in upsert logic without
     * loading the full entity.
     */
    boolean existsByKeycloakId(String keycloakId);

    /**
     * Check duplicate email within a tenant (emails should be unique globally,
     * but validated here for clear error messages).
     */
    boolean existsByEmailAndTenantId(String email, String tenantId);
}
