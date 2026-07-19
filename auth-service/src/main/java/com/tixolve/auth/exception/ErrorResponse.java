package com.tixolve.auth.exception;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.List;

/**
 * Consistent error response shape returned by this service on all error conditions.
 *
 * <p>All services in this platform use the same error shape. This is defined here
 * but will be extracted to a shared library if the number of copy-paste instances
 * grows beyond acceptable duplication.
 *
 * <p><b>INTERVIEW NOTE — Why a consistent error shape?</b>
 * If every service returns errors in a different format, the frontend must handle
 * N different error structures. A consistent shape means one error-handling hook
 * in the frontend handles all services. It's also a sign of mature API design.
 *
 * <p>{@code @JsonInclude(NON_NULL)} omits the {@code fieldErrors} field when it
 * is null (only present for validation errors, not for 404/500 errors).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(
        int           status,
        String        error,
        String        message,
        String        path,
        Instant       timestamp,
        List<FieldError> fieldErrors  // null except for 400 validation errors
) {

    /** Nested record for individual field-level validation failures */
    public record FieldError(String field, String message) {}

    /** Factory for simple errors (404, 403, 500) */
    public static ErrorResponse of(int status, String error, String message, String path) {
        return new ErrorResponse(status, error, message, path, Instant.now(), null);
    }

    /** Factory for validation errors (400) with per-field details */
    public static ErrorResponse validation(String path, List<FieldError> fieldErrors) {
        return new ErrorResponse(
                400, "Bad Request", "Validation failed", path, Instant.now(), fieldErrors
        );
    }
}
