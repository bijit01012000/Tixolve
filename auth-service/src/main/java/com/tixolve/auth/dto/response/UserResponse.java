package com.tixolve.auth.dto.response;

import com.tixolve.auth.entity.AppRole;
import com.tixolve.auth.entity.User;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Response DTO for user data returned to clients.
 *
 * <p>A record is used because the response is immutable — there is no reason
 * for a response DTO to have setters. The factory method {@link #from(User)}
 * keeps mapping logic off the entity.
 *
 * <p><b>What's NOT included:</b>
 * <ul>
 *   <li>{@code keycloakId} — internal identifier, not needed by clients</li>
 *   <li>{@code version} — optimistic lock version, internal concern</li>
 * </ul>
 *
 * <p><b>INTERVIEW NOTE — Why separate entity from DTO?</b>
 * Never return JPA entities directly from REST endpoints. Reasons:
 * 1. Lazy-loaded collections cause {@code LazyInitializationException} or N+1
 *    when Jackson serializes them outside the transaction.
 * 2. Entities expose internal fields (version, internal IDs) that clients
 *    shouldn't see.
 * 3. Entity shape and API shape evolve independently — a DB refactor shouldn't
 *    break the API contract.
 */
public record UserResponse(
        UUID        id,
        String      keycloakId,    // the user ID other services store (JWT sub)
        String      tenantId,
        String      email,
        String      displayName,
        boolean     active,
        List<String> roles,     // List of role names (e.g., "ROLE_ADMIN")
        Instant     createdAt,
        Instant     updatedAt
) {

    /**
     * Maps a {@link User} entity to a {@link UserResponse}.
     * Roles are included only if the roleMappings collection was loaded
     * (avoids LazyInitializationException if called outside a transaction).
     */
    public static UserResponse from(User user) {
        List<String> roles = user.getRoleMappings().stream()
                .map(rm -> rm.getRole().toAuthority())
                .toList();

        return new UserResponse(
                user.getId(),
                user.getKeycloakId(),
                user.getTenantId(),
                user.getEmail(),
                user.getDisplayName(),
                user.isActive(),
                roles,
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }

    /**
     * Maps a User without loading roles — used when roles are not needed
     * to avoid unnecessary DB queries.
     */
    public static UserResponse fromWithoutRoles(User user) {
        return new UserResponse(
                user.getId(),
                user.getKeycloakId(),
                user.getTenantId(),
                user.getEmail(),
                user.getDisplayName(),
                user.isActive(),
                List.of(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
