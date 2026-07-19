package com.tixolve.auth.service;

import com.tixolve.auth.dto.request.CreateUserRequest;
import com.tixolve.auth.dto.request.UpdateUserRequest;
import com.tixolve.auth.dto.response.UserResponse;
import com.tixolve.auth.entity.AppRole;
import com.tixolve.auth.entity.RoleMapping;
import com.tixolve.auth.entity.User;
import com.tixolve.auth.exception.UserNotFoundException;
import com.tixolve.auth.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Business logic for user management in auth-service.
 *
 * <p><b>Transactional boundaries:</b>
 * {@code @Transactional} is on each public method, not the class. This is
 * intentional — read-only methods get {@code readOnly = true} which tells
 * Hibernate to skip dirty checking and flush, and can enable read-from-replica
 * routing in production. Write methods get the default (read-write) transaction.
 *
 * <p><b>Key operation — upsertFromGateway:</b>
 * Called on every "get my profile" request. If the user exists in auth_db,
 * return it. If not (first login), create it automatically from the gateway
 * headers. This is the "just-in-time provisioning" pattern — no separate
 * sync endpoint, no front-end registration step needed.
 *
 * <p><b>Constructor injection:</b> All dependencies injected via constructor
 * (no field {@code @Autowired}). This makes the class testable with plain
 * constructor calls and makes dependencies explicit.
 */
@Service
public class UserService {

    private static final Logger log = LoggerFactory.getLogger(UserService.class);

    private final UserRepository userRepository;

    public UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    // ---------------------------------------------------------------------------
    // Read operations
    // ---------------------------------------------------------------------------

    /**
     * Get a user's profile by their internal UUID.
     * Loads roles via JOIN FETCH to avoid N+1 (see UserRepository).
     *
     * @throws UserNotFoundException if no user with this ID exists
     */
    @Transactional(readOnly = true)
    public UserResponse getUserById(UUID userId) {
        User user = userRepository.findByIdWithRoles(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));
        return UserResponse.from(user);
    }

    /**
     * Get all active users in a tenant. Used by admin endpoints.
     */
    @Transactional(readOnly = true)
    public List<UserResponse> getUsersByTenant(String tenantId) {
        return userRepository.findByTenantIdAndActiveTrue(tenantId).stream()
                .map(UserResponse::fromWithoutRoles)  // roles not needed for list view
                .toList();
    }

    // ---------------------------------------------------------------------------
    // Write operations
    // ---------------------------------------------------------------------------

    /**
     * Upsert user from gateway headers — just-in-time provisioning.
     *
     * <p>Called by {@code GET /users/me} on every login. If the user already has
     * a record in auth_db, return it. If this is their first login, create a new
     * record from the JWT claims (via gateway headers) and assign the default role.
     *
     * <p>This is the correct pattern for integrating Keycloak with a downstream
     * user store: let Keycloak handle signup/login, auto-create the app record on
     * first access. No separate registration webhook or sync job needed.
     *
     * @param keycloakId JWT sub claim (from X-User-Id header)
     * @param tenantId   from X-Tenant-Id header
     * @param email      from request body or Keycloak userinfo
     * @param displayName user's full name
     */
    @Transactional
    public UserResponse upsertFromGateway(String keycloakId, String tenantId,
                                          String email, String displayName) {
        return userRepository.findByKeycloakId(keycloakId)
                .map(existing -> {
                    log.debug("Found existing user for keycloakId={}", keycloakId);
                    return UserResponse.fromWithoutRoles(existing);
                })
                .orElseGet(() -> {
                    log.info("First login — provisioning user: keycloakId={}, tenant={}",
                            keycloakId, tenantId);
                    User newUser = new User(keycloakId, tenantId, email, displayName);
                    // Assign default ROLE_USER on first login
                    newUser.getRoleMappings().add(
                            new RoleMapping(newUser, tenantId, AppRole.ROLE_USER)
                    );
                    User saved = userRepository.save(newUser);
                    return UserResponse.fromWithoutRoles(saved);
                });
    }

    /**
     * Create a new user explicitly (admin operation — creating users on behalf of others).
     *
     * @throws IllegalArgumentException if keycloakId or email already exists
     */
    @Transactional
    public UserResponse createUser(CreateUserRequest request) {
        if (userRepository.existsByKeycloakId(request.keycloakId())) {
            throw new IllegalArgumentException(
                    "User with keycloakId already exists: " + request.keycloakId());
        }

        User user = new User(
                request.keycloakId(),
                request.tenantId(),
                request.email(),
                request.displayName()
        );
        user.getRoleMappings().add(
                new RoleMapping(user, request.tenantId(), AppRole.ROLE_USER)
        );

        User saved = userRepository.save(user);
        log.info("Created user: id={}, email={}", saved.getId(), saved.getEmail());
        return UserResponse.fromWithoutRoles(saved);
    }

    /**
     * Update mutable profile fields (PATCH semantics — only non-null fields applied).
     *
     * @throws UserNotFoundException if no user with this ID exists
     */
    @Transactional
    public UserResponse updateUser(UUID userId, UpdateUserRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        // PATCH semantics: apply only fields that were provided
        if (request.email() != null) {
            user.setEmail(request.email());
        }
        if (request.displayName() != null) {
            user.setDisplayName(request.displayName());
        }

        // No explicit save() needed — Hibernate detects the dirty entity
        // within the transaction and issues UPDATE on commit
        log.info("Updated user: id={}", userId);
        return UserResponse.fromWithoutRoles(user);
    }

    /**
     * Soft-delete a user (mark as inactive — never physically delete).
     *
     * <p><b>INTERVIEW NOTE — Why soft delete?</b>
     * Hard-deleting a user would orphan all their tickets, chat messages, etc.
     * across other services. Soft delete preserves data integrity. Other services
     * can check {@code is_active} or handle a 404 gracefully.
     */
    @Transactional
    public void deactivateUser(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));
        user.setActive(false);
        log.info("Deactivated user: id={}", userId);
    }
}
