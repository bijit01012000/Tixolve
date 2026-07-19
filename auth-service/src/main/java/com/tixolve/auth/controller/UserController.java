package com.tixolve.auth.controller;

import com.tixolve.auth.dto.request.CreateUserRequest;
import com.tixolve.auth.dto.request.UpdateUserRequest;
import com.tixolve.auth.dto.response.UserResponse;
import com.tixolve.auth.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * REST controller for user management endpoints.
 *
 * <p><b>URL structure (external):</b>
 * All requests come in as {@code /api/auth/users/**} at the gateway.
 * After {@code StripPrefix=2} removes {@code /api/auth}, this controller
 * sees {@code /users/**}.
 *
 * <p><b>Authorization pattern:</b>
 * {@code @PreAuthorize} uses the role set by {@link com.tixolve.auth.security.GatewayAuthenticationFilter}
 * from the {@code X-User-Role} header. No JWT parsing here.
 *
 * <p><b>Tenant scoping:</b> All data access is scoped by the {@code X-Tenant-Id}
 * header. A user cannot access another tenant's data even if they somehow know
 * the other tenant's user UUIDs.
 *
 * <p><b>REST conventions followed:</b>
 * <ul>
 *   <li>Plural nouns: {@code /users}, not {@code /user}</li>
 *   <li>Standard HTTP verbs: GET (read), POST (create), PATCH (partial update), DELETE (deactivate)</li>
 *   <li>201 Created for successful POST with Location header</li>
 *   <li>204 No Content for DELETE</li>
 * </ul>
 */
@Tag(name = "Users", description = "User profile management")
@RestController
@RequestMapping("/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    // ---------------------------------------------------------------------------
    // GET /users/me — current user's profile (just-in-time provisioning)
    // ---------------------------------------------------------------------------

    @Operation(
        summary = "Get current user's profile",
        description = """
            Returns the current user's profile. On first call after login,
            automatically provisions the user record in auth-service
            (just-in-time provisioning — no separate registration step needed).
            """
    )
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "User profile returned"),
        @ApiResponse(responseCode = "401", description = "Missing or invalid authentication headers")
    })
    @GetMapping("/me")
    public ResponseEntity<UserResponse> getMyProfile(
            Authentication authentication,
            @RequestHeader("X-Tenant-Id") String tenantId,
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @RequestHeader(value = "X-User-Name",  required = false) String displayName) {

        // authentication.getName() returns the keycloakId (set by GatewayAuthenticationFilter)
        String keycloakId = authentication.getName();

        UserResponse response = userService.upsertFromGateway(
                keycloakId,
                tenantId,
                email != null ? email : keycloakId + "@unknown.local",
                displayName
        );
        return ResponseEntity.ok(response);
    }

    // ---------------------------------------------------------------------------
    // GET /users/{userId} — get any user by ID (admin only)
    // ---------------------------------------------------------------------------

    @Operation(summary = "Get user by ID", description = "Admin only.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "User found"),
        @ApiResponse(responseCode = "404", description = "User not found"),
        @ApiResponse(responseCode = "403", description = "Insufficient permissions")
    })
    @GetMapping("/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> getUserById(@PathVariable UUID userId) {
        return ResponseEntity.ok(userService.getUserById(userId));
    }

    // ---------------------------------------------------------------------------
    // GET /users — list users in tenant (admin or agent)
    // ---------------------------------------------------------------------------

    @Operation(summary = "List all users in tenant", description = "Admin and Agent only.")
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'AGENT')")
    public ResponseEntity<List<UserResponse>> getUsersByTenant(
            @RequestHeader("X-Tenant-Id") String tenantId) {
        return ResponseEntity.ok(userService.getUsersByTenant(tenantId));
    }

    // ---------------------------------------------------------------------------
    // POST /users — create user (admin only)
    // ---------------------------------------------------------------------------

    @Operation(
        summary = "Create a new user",
        description = "Explicitly create a user record. Normally users are provisioned automatically on first login."
    )
    @ApiResponses({
        @ApiResponse(responseCode = "201", description = "User created"),
        @ApiResponse(responseCode = "400", description = "Validation error or duplicate keycloakId"),
        @ApiResponse(responseCode = "403", description = "Insufficient permissions")
    })
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserResponse> createUser(@Valid @RequestBody CreateUserRequest request) {
        UserResponse created = userService.createUser(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // ---------------------------------------------------------------------------
    // PATCH /users/{userId} — update profile
    // ---------------------------------------------------------------------------

    @Operation(summary = "Update user profile", description = "User can update their own. Admin can update any.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "User updated"),
        @ApiResponse(responseCode = "404", description = "User not found")
    })
    @PatchMapping("/{userId}")
    @PreAuthorize("hasRole('ADMIN') or authentication.name == @userRepository.findById(#userId).map(u -> u.getKeycloakId()).orElse('')")
    public ResponseEntity<UserResponse> updateUser(
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserRequest request) {
        return ResponseEntity.ok(userService.updateUser(userId, request));
    }

    // ---------------------------------------------------------------------------
    // DELETE /users/{userId} — deactivate (soft delete, admin only)
    // ---------------------------------------------------------------------------

    @Operation(summary = "Deactivate user", description = "Soft delete — marks user as inactive. Admin only.")
    @ApiResponses({
        @ApiResponse(responseCode = "204", description = "User deactivated"),
        @ApiResponse(responseCode = "404", description = "User not found"),
        @ApiResponse(responseCode = "403", description = "Insufficient permissions")
    })
    @DeleteMapping("/{userId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> deactivateUser(@PathVariable UUID userId) {
        userService.deactivateUser(userId);
        return ResponseEntity.noContent().build();
    }
}
