package com.tixolve.gateway.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity.CsrfSpec;
import org.springframework.security.web.server.SecurityWebFilterChain;

/**
 * Spring Security configuration for the API Gateway (WebFlux / reactive).
 *
 * <p><b>Design decisions:</b>
 * <ul>
 *   <li><b>CSRF disabled:</b> The gateway is stateless — no session cookies,
 *       only Bearer tokens. CSRF protection is only relevant for cookie-based
 *       session authentication.</li>
 *   <li><b>JWT validation:</b> Delegated entirely to Spring Security's built-in
 *       OAuth2 Resource Server support. It fetches public keys from Keycloak's
 *       JWKS URI (configured in application.yml), caches them, and validates
 *       every incoming token. We don't write our own JWT parsing logic — that
 *       is a known footgun (clock skew, algorithm confusion, key rotation).</li>
 *   <li><b>Actuator endpoints:</b> /actuator/health and /actuator/prometheus are
 *       open — the load balancer and Prometheus need them without a token.</li>
 *   <li><b>All other paths:</b> require a valid JWT. The route-level rate limiter
 *       and downstream services never see unauthenticated requests.</li>
 * </ul>
 *
 * <p><b>INTERVIEW NOTE — Why not validate JWT in every service?</b>
 * Every service doing its own JWKS call adds latency (even cached) and duplicates
 * security logic. The gateway is already the sole ingress — making it the single
 * trust boundary is the standard pattern.
 */
@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    /**
     * Configures the reactive security filter chain.
     *
     * <p>Order of filters (implicit):
     * <ol>
     *   <li>CORS filter (applied first via globalcors config in application.yml)</li>
     *   <li>Security filter chain (this bean)</li>
     *   <li>JwtClaimsExtractionFilter (GlobalFilter, runs after authentication)</li>
     *   <li>Route filters (rate limiter, StripPrefix, etc.)</li>
     *   <li>Proxy to downstream service</li>
     * </ol>
     */
    @Bean
    public SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        return http
                // Stateless API — no CSRF needed
                .csrf(CsrfSpec::disable)

                .authorizeExchange(exchanges -> exchanges
                        // Public endpoints — no token required
                        .pathMatchers(
                                "/actuator/health",
                                "/actuator/health/**",
                                "/actuator/prometheus"
                        ).permitAll()
                        // Everything else requires a valid JWT
                        .anyExchange().authenticated()
                )

                // OAuth2 Resource Server with JWT.
                // Spring Boot auto-configures the JwtDecoder from:
                //   spring.security.oauth2.resourceserver.jwt.jwk-set-uri (in application.yml)
                // No manual JwtDecoder bean needed — let auto-config handle JWKS caching,
                // key rotation, and algorithm negotiation.
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> {}) // relies on application.yml for jwk-set-uri
                )

                .build();
    }
}
