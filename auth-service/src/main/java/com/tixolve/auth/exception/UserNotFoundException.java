package com.tixolve.auth.exception;

import java.util.UUID;

/**
 * Thrown when a user cannot be found by the given identifier.
 * Mapped to HTTP 404 by {@link GlobalExceptionHandler}.
 */
public class UserNotFoundException extends RuntimeException {

    public UserNotFoundException(UUID userId) {
        super("User not found: " + userId);
    }

    public UserNotFoundException(String keycloakId) {
        super("User not found for keycloakId: " + keycloakId);
    }
}
