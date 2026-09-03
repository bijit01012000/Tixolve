package com.tixolve.gateway.config;

import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity.CsrfSpec;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.oauth2.server.resource.web.server.authentication.ServerBearerTokenAuthenticationConverter;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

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
 *   <li><b>CORS lives in the security chain, not just globalcors:</b> the
 *       {@code spring.cloud.gateway.globalcors} config runs at the handler
 *       level — AFTER this filter chain. Without {@code .cors()} here, an
 *       unauthenticated OPTIONS preflight is rejected with 401 (no CORS
 *       headers), and every browser API call dies before it starts. Spring
 *       Security's CorsFilter must answer preflights itself.</li>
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

    private final CorsConfigurationSource corsConfigurationSource;

    public SecurityConfig(
            @Value("${app.cors.allowed-origins:http://localhost:5173,http://localhost:3000}")
            List<String> allowedOrigins) {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        org.springframework.web.cors.CorsConfiguration config =
                new org.springframework.web.cors.CorsConfiguration();
        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);
        source.registerCorsConfiguration("/**", config);
        this.corsConfigurationSource = source;
    }

    /**
     * Configures the reactive security filter chain.
     *
     * <p>Order of filters (implicit):
     * <ol>
     *   <li>CORS filter (Spring Security's, via .cors() — answers preflights)</li>
     *   <li>Security filter chain (this bean)</li>
     *   <li>JwtClaimsExtractionFilter (GlobalFilter, runs after authentication)</li>
     *   <li>Route filters (rate limiter, StripPrefix, etc.)</li>
     *   <li>Proxy to downstream service</li>
     * </ol>
     */
    @Bean
    public SecurityWebFilterChain springSecurityFilterChain(ServerHttpSecurity http) {
        // Bearer converter reads ONLY the Authorization header. The default
        // converter also reads the URI query param, which 400s with
        // "Found multiple bearer tokens" on the /ws handshake (the
        // WebSocketTokenHeaderFilter legitimately promotes the query token
        // to a header — RFC 6750 §2.3 — and both copies are then visible).
        ServerBearerTokenAuthenticationConverter bearerConverter =
                new ServerBearerTokenAuthenticationConverter();
        bearerConverter.setAllowUriQueryParameter(false);

        return http
                // Stateless API — no CSRF needed
                .csrf(CsrfSpec::disable)

                // Must be enabled here: Spring Security runs before the gateway
                // handler, so it owns preflight (OPTIONS) responses. Without this,
                // preflights are 401'd with no CORS headers and the SPA cannot
                // call any API from the browser.
                .cors(cors -> cors.configurationSource(corsConfigurationSource))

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
                        .bearerTokenConverter(bearerConverter)
                        .jwt(jwt -> {}) // relies on application.yml for jwk-set-uri
                )

                .build();
    }
}
