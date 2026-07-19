package com.tixolve.auth.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Gateway Authentication Filter — translates trusted gateway headers into a
 * Spring Security {@link org.springframework.security.core.Authentication} object.
 *
 * <p>The api-gateway validates the JWT and injects three headers:
 * <ul>
 *   <li>{@code X-User-Id}   — Keycloak subject UUID (stable user identifier)</li>
 *   <li>{@code X-Tenant-Id} — Tenant the user belongs to</li>
 *   <li>{@code X-User-Role} — Highest-privilege role (ROLE_USER / ROLE_AGENT / ROLE_ADMIN)</li>
 *   <li>{@code X-Trace-Id}  — Request trace ID for correlated logging</li>
 * </ul>
 *
 * <p>This filter reads those headers and creates a {@link UsernamePasswordAuthenticationToken}
 * that Spring Security recognizes. This enables:
 * <ul>
 *   <li>{@code @PreAuthorize("hasRole('ADMIN')")} on controller methods</li>
 *   <li>{@code SecurityContextHolder.getContext().getAuthentication().getName()} → userId</li>
 * </ul>
 *
 * <p><b>MDC population:</b> Also sets {@code traceId}, {@code tenantId}, {@code userId} in
 * the Mapped Diagnostic Context so every log line in this request automatically
 * includes them — no manual log parameter needed.
 *
 * <p><b>Security note:</b> This filter trusts these headers unconditionally. It is
 * the gateway's responsibility to validate the JWT and ensure these headers are
 * not client-spoofed. This service must NEVER be reachable directly from clients.
 *
 * <p><b>Extends {@link OncePerRequestFilter}:</b> Guarantees this filter runs
 * exactly once per request, even in complex filter chain scenarios (forward, include).
 */
@Component
public class GatewayAuthenticationFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(GatewayAuthenticationFilter.class);

    // Header names — must match exactly what JwtClaimsExtractionFilter injects
    private static final String HEADER_USER_ID   = "X-User-Id";
    private static final String HEADER_TENANT_ID = "X-Tenant-Id";
    private static final String HEADER_USER_ROLE = "X-User-Role";
    private static final String HEADER_TRACE_ID  = "X-Trace-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        String userId   = request.getHeader(HEADER_USER_ID);
        String tenantId = request.getHeader(HEADER_TENANT_ID);
        String userRole = request.getHeader(HEADER_USER_ROLE);
        String traceId  = request.getHeader(HEADER_TRACE_ID);

        // Populate MDC for structured logging — every log line in this request
        // will automatically include these fields (see logback-spring.xml)
        if (traceId  != null) MDC.put("traceId",  traceId);
        if (tenantId != null) MDC.put("tenantId", tenantId);
        if (userId   != null) MDC.put("userId",   userId);

        try {
            // Only populate SecurityContext if headers are present and context is empty
            // (avoid overwriting an existing authentication in rare edge cases)
            if (userId != null && SecurityContextHolder.getContext().getAuthentication() == null) {

                // Build a Spring Security authority from the role header
                List<SimpleGrantedAuthority> authorities = userRole != null
                        ? List.of(new SimpleGrantedAuthority(userRole))
                        : List.of(new SimpleGrantedAuthority("ROLE_USER"));

                // principal = userId (accessible via authentication.getName() in controllers)
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(userId, null, authorities);
                authentication.setDetails(
                        new WebAuthenticationDetailsSource().buildDetails(request));

                SecurityContextHolder.getContext().setAuthentication(authentication);
                log.debug("Set SecurityContext: userId={}, role={}", userId, userRole);
            }

            filterChain.doFilter(request, response);

        } finally {
            // CRITICAL: clear MDC after each request to prevent context leaking
            // to the next request handled by this thread
            MDC.clear();
            SecurityContextHolder.clearContext();
        }
    }
}
