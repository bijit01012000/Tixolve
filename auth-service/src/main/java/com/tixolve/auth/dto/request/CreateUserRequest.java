package com.tixolve.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * DTO for creating a new user in auth-service.
 *
 * <p>Uses a Java record — immutable by default, no boilerplate.
 * Java 21 records are the idiomatic choice for DTOs.
 *
 * <p>This is called by the frontend after a user's first Keycloak login
 * to register their profile in auth-service. The {@code keycloakId} is the
 * JWT {@code sub} claim — the gateway passes it via {@code X-User-Id} header,
 * so the controller reads it from there rather than from this body.
 *
 * <p><b>Validation:</b> {@code @Valid} on the controller parameter triggers
 * Bean Validation. Any violation throws {@code MethodArgumentNotValidException}
 * which is caught by {@link com.tixolve.auth.exception.GlobalExceptionHandler}.
 */
public record CreateUserRequest(

        @NotBlank(message = "Keycloak ID is required")
        @Size(max = 36, message = "Keycloak ID must be at most 36 characters")
        String keycloakId,

        @NotBlank(message = "Tenant ID is required")
        @Size(max = 100, message = "Tenant ID must be at most 100 characters")
        String tenantId,

        @NotBlank(message = "Email is required")
        @Email(message = "Email must be a valid email address")
        @Size(max = 255, message = "Email must be at most 255 characters")
        String email,

        @Size(max = 255, message = "Display name must be at most 255 characters")
        String displayName
) {}
