package com.tixolve.gateway.filter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * JWT Claims Extraction Filter — the gateway's most critical security component.
 *
 * <p>After Spring Security validates the JWT (earlier in the filter chain), this
 * filter extracts business-relevant claims from the token and injects them as
 * trusted internal HTTP headers. Downstream services read these headers instead
 * of re-validating the JWT themselves.
 *
 * <p><b>Headers injected:</b>
 * <ul>
 *   <li>{@code X-User-Id}    — JWT subject (Keycloak UUID, stable user identifier)</li>
 *   <li>{@code X-Tenant-Id}  — Custom {@code tenant_id} claim from Keycloak user attribute</li>
 *   <li>{@code X-User-Role}  — Highest-privilege role from {@code realm_access.roles}</li>
 * </ul>
 *
 * <p><b>Security contract:</b> These headers are meaningful ONLY because the gateway
 * is the sole ingress and validates the JWT before this filter runs. If a client
 * sent forged X-User-Id headers directly, they would be overwritten here with the
 * real values from the validated token.
 *
 * <p><b>INTERVIEW NOTE — Why headers instead of passing the raw JWT downstream?</b>
 * Downstream services using the JWT directly would need access to Keycloak's JWKS
 * endpoint (N redundant calls) and would need to understand Keycloak's claim
 * structure. Headers provide a stable internal contract: downstream services don't
 * care which IdP issued the token — they just read the headers. This also makes
 * swapping identity providers much easier (change only this filter, not N services).
 *
 * <p><b>INTERVIEW NOTE — Ordering:</b> {@code Ordered.LOWEST_PRECEDENCE - 100}
 * ensures this filter runs AFTER Spring Security's authentication filter but BEFORE
 * the route's own filters (rate limiter, StripPrefix, proxy). The authentication
 * filter must populate the SecurityContext first — we depend on it here.
 */
@Component
public class JwtClaimsExtractionFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(JwtClaimsExtractionFilter.class);

    // Internal header names — downstream services read these
    static final String HEADER_USER_ID    = "X-User-Id";
    static final String HEADER_TENANT_ID  = "X-Tenant-Id";
    static final String HEADER_USER_ROLE  = "X-User-Role";
    static final String HEADER_USER_EMAIL = "X-User-Email";
    static final String HEADER_USER_NAME  = "X-User-Name";

    // Keycloak JWT claim names
    private static final String CLAIM_TENANT_ID   = "tenant_id";
    private static final String CLAIM_REALM_ACCESS = "realm_access";
    private static final String CLAIM_ROLES        = "roles";

    @Override
    public int getOrder() {
        // Run after Spring Security (which runs at Ordered.HIGHEST_PRECEDENCE)
        // but before route-specific filters
        return Ordered.LOWEST_PRECEDENCE - 100;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return ReactiveSecurityContextHolder.getContext()
                .map(ctx -> ctx.getAuthentication())
                .filter(auth -> auth instanceof JwtAuthenticationToken)
                .cast(JwtAuthenticationToken.class)
                .map(jwtAuth -> {
                    Jwt jwt = jwtAuth.getToken();

                    // Extract claims from validated JWT
                    String userId   = jwt.getSubject();                           // Keycloak UUID
                    String tenantId = extractTenantId(jwt);
                    String role     = extractHighestRole(jwt);

                    log.debug("Injecting gateway headers: userId={}, tenantId={}, role={}",
                            userId, tenantId, role);

                    // Mutate the request to add our trusted headers.
                    // Immutable request → create a new instance with the added headers.
                    // Every header is set or removed, so a client can never forge one.
                    ServerHttpRequest mutatedRequest = exchange.getRequest().mutate()
                            .header(HEADER_USER_ID,   userId)
                            .header(HEADER_TENANT_ID, tenantId)
                            .header(HEADER_USER_ROLE, role)
                            .headers(h -> {
                                setOrRemove(h, HEADER_USER_EMAIL, jwt.getClaimAsString("email"));
                                setOrRemove(h, HEADER_USER_NAME,  jwt.getClaimAsString("name"));
                            })
                            .build();

                    return exchange.mutate().request(mutatedRequest).build();
                })
                // If no JWT auth (e.g., an open endpoint that passed SecurityConfig),
                // forward the exchange unchanged
                .defaultIfEmpty(exchange)
                .flatMap(chain::filter);
    }

    /** HTTP headers are ASCII-only, so any other value is dropped rather than corrupted. */
    private static void setOrRemove(HttpHeaders headers, String name, String value) {
        if (value != null && value.chars().allMatch(c -> c >= 0x20 && c < 0x7F)) {
            headers.set(name, value);
        } else {
            headers.remove(name);
        }
    }

    /**
     * Extracts the tenant_id custom claim injected by Keycloak's protocol mapper.
     * Falls back to "default" so downstream services always have a non-null value.
     */
    private String extractTenantId(Jwt jwt) {
        return Optional.ofNullable(jwt.getClaimAsString(CLAIM_TENANT_ID))
                .filter(t -> !t.isBlank())
                .orElse("default");
    }

    /**
     * Extracts the highest-privilege role from {@code realm_access.roles}.
     *
     * <p>Keycloak stores realm roles as:
     * <pre>{@code "realm_access": { "roles": ["ROLE_USER", "ROLE_AGENT", "offline_access"] }}</pre>
     *
     * <p>We evaluate roles in descending privilege order and return the first match.
     * Downstream services use @PreAuthorize with the returned role string.
     */
    @SuppressWarnings("unchecked")
    private String extractHighestRole(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap(CLAIM_REALM_ACCESS);
        if (realmAccess == null) {
            return "ROLE_USER";
        }

        List<String> roles = (List<String>) realmAccess.get(CLAIM_ROLES);
        if (roles == null || roles.isEmpty()) {
            return "ROLE_USER";
        }

        // Privilege order: highest first
        if (roles.contains("ROLE_ADMIN")) return "ROLE_ADMIN";
        if (roles.contains("ROLE_AGENT")) return "ROLE_AGENT";
        if (roles.contains("ROLE_USER"))  return "ROLE_USER";

        return "ROLE_USER"; // safe default
    }
}
