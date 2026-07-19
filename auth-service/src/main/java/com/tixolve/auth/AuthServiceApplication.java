package com.tixolve.auth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Auth Service — app-level user and tenant metadata.
 *
 * <p><b>What this service is:</b> A thin adapter that bridges Keycloak's identity
 * data with the application's business context. Keycloak knows who you are
 * (authentication). This service knows what you can do (authorization metadata)
 * and what tenant you belong to.
 *
 * <p><b>What this service is NOT:</b> It is not a replacement for Keycloak.
 * It does not issue tokens, manage passwords, or validate JWTs.
 *
 * <p><b>Trust model:</b> This service only accepts requests that have passed
 * through the api-gateway. It reads the injected headers ({@code X-User-Id},
 * {@code X-Tenant-Id}, {@code X-User-Role}) and trusts them unconditionally.
 * See {@code GatewayAuthenticationFilter} for how those headers become a Spring
 * Security {@code Authentication} object, enabling {@code @PreAuthorize}.
 *
 * <p><b>Database:</b> {@code auth_db} — tables: {@code users}, {@code role_mappings}.
 * Schema is managed by Flyway migrations in {@code db/migration/}.
 */
@SpringBootApplication
public class AuthServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(AuthServiceApplication.class, args);
    }
}
