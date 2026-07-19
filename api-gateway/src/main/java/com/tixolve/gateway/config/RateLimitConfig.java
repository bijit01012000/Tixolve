package com.tixolve.gateway.config;

import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.core.context.ReactiveSecurityContextHolder;
import reactor.core.publisher.Mono;

/**
 * Rate limiter key resolver configuration.
 *
 * <p>Spring Cloud Gateway's built-in {@code RequestRateLimiter} filter needs a
 * {@link KeyResolver} to determine the "bucket" for each request. We rate-limit
 * per authenticated user (JWT subject), falling back to IP address for public
 * endpoints where no token is present.
 *
 * <p><b>Algorithm:</b> Token-bucket (sliding window) backed by Redis.
 * Parameters per route in application.yml:
 * <ul>
 *   <li>{@code replenishRate} — tokens added per second (sustained rate)</li>
 *   <li>{@code burstCapacity} — maximum tokens in the bucket (burst allowance)</li>
 * </ul>
 *
 * <p><b>INTERVIEW NOTE — Why Redis for rate limiting?</b>
 * Stateless services can run as multiple instances. An in-memory counter would
 * only track requests to ONE instance — a user could hit 10x the limit by
 * spreading requests across 10 instances. Redis provides a shared, atomic counter
 * visible to all gateway instances. Lua scripts in Spring Cloud Gateway ensure
 * the check-and-decrement is atomic (no race condition).
 */
@Configuration
public class RateLimitConfig {

    /**
     * Rate-limit key: authenticated user's subject claim (UUID from Keycloak).
     *
     * <p>This key is used in application.yml routes via:
     * {@code key-resolver: "#{@userKeyResolver}"}
     *
     * <p>Reads from Spring Security's reactive context — works because
     * {@link SecurityConfig} runs the JWT authentication filter before
     * any route filters execute.
     */
    @Bean
    public KeyResolver userKeyResolver() {
        return exchange -> ReactiveSecurityContextHolder.getContext()
                // Authentication.getName() returns the JWT subject (Keycloak user UUID)
                .map(ctx -> ctx.getAuthentication().getName())
                // For unauthenticated paths (actuator), fall back to remote IP
                .switchIfEmpty(
                        Mono.justOrEmpty(exchange.getRequest().getRemoteAddress())
                                .map(addr -> "ip:" + addr.getAddress().getHostAddress())
                                .defaultIfEmpty("anonymous")
                );
    }
}
