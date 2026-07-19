package com.tixolve.auth.config;

import com.tixolve.auth.security.GatewayAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Spring Security configuration for auth-service.
 *
 * <p><b>Key design decisions:</b>
 *
 * <ol>
 *   <li><b>CSRF disabled:</b> Stateless service — no session cookies, only
 *       trusted headers from the gateway. CSRF protection is irrelevant.</li>
 *
 *   <li><b>Stateless session:</b> No HttpSession created. Authentication is
 *       re-established from gateway headers on every request by
 *       {@link GatewayAuthenticationFilter}.</li>
 *
 *   <li><b>Custom filter before UsernamePasswordAuthenticationFilter:</b>
 *       {@code GatewayAuthenticationFilter} reads the {@code X-User-Id} and
 *       {@code X-User-Role} headers and populates the Spring Security context.
 *       This enables {@code @PreAuthorize("hasRole('ADMIN')")} on controllers
 *       without any JWT re-validation in this service.</li>
 *
 *   <li><b>@EnableMethodSecurity:</b> Enables {@code @PreAuthorize} on
 *       controller and service methods. Without this annotation, {@code @PreAuthorize}
 *       is silently ignored (a common gotcha).</li>
 *
 *   <li><b>Actuator + Swagger open:</b> Health endpoint for Docker healthcheck;
 *       Swagger UI for API exploration during development.</li>
 * </ol>
 *
 * <p><b>INTERVIEW NOTE — Why not also validate the JWT here?</b>
 * This service is not reachable from outside the Docker network. The only way a
 * request reaches it is through the gateway, which has already validated the JWT
 * and stripped out any spoofed headers. Adding JWT validation here would be:
 * a) redundant (the gateway already did it),
 * b) costly (another JWKS call or cache lookup per request),
 * c) unnecessary coupling (this service now needs to know about Keycloak).
 * The trade-off: if the gateway's network boundary is breached, a forged
 * X-User-Id header would be trusted. Acceptable for this architecture.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity   // Required for @PreAuthorize to work
public class SecurityConfig {

    private final GatewayAuthenticationFilter gatewayAuthenticationFilter;

    // Constructor injection — no field @Autowired (project convention)
    public SecurityConfig(GatewayAuthenticationFilter gatewayAuthenticationFilter) {
        this.gatewayAuthenticationFilter = gatewayAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Populate SecurityContext from gateway headers BEFORE Spring Security
                // tries to authenticate via the standard mechanisms
                .addFilterBefore(gatewayAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth
                        // Public: Docker healthcheck, Prometheus scrape, Swagger UI
                        .requestMatchers(
                                "/actuator/health",
                                "/actuator/health/**",
                                "/actuator/prometheus",
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll()
                        // Everything else requires the gateway to have injected a valid user ID
                        .anyRequest().authenticated()
                )
                .build();
    }
}
