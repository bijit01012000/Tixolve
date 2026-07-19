package com.tixolve.auth.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;

/**
 * DTO for updating a user's mutable profile fields.
 *
 * <p>All fields are optional (nullable) — this is a PATCH-style update.
 * Only non-null fields are applied in the service layer.
 *
 * <p>Fields that cannot be changed after creation (keycloakId, tenantId) are
 * intentionally absent from this DTO — a clean API contract that prevents
 * callers from attempting to change immutable identity fields.
 */
public record UpdateUserRequest(

        @Email(message = "Email must be a valid email address")
        @Size(max = 255, message = "Email must be at most 255 characters")
        String email,          // nullable — only update if provided

        @Size(max = 255, message = "Display name must be at most 255 characters")
        String displayName     // nullable — only update if provided
) {}
