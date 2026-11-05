package com.tixolve.chat.security;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.slf4j.MDC;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.List;

/**
 * Rebuilds the Spring SecurityContext from the gateway's trusted headers.
 *
 * <p><b>Async dispatch handling (SSE):</b> the chat streaming endpoint returns
 * an {@link org.springframework.web.servlet.mvc.method.annotation.SseEmitter};
 * the servlet thread is released immediately and an async worker drives the
 * stream. Two consequences, both handled here:
 * <ol>
 *   <li>The filter must RE-RUN on Tomcat's async error/timeout dispatch —
 *       otherwise the re-dispatched request hits Spring Security's
 *       AuthorizationFilter with an empty context and surfaces as a bare
 *       403 mid-stream (the "SSE timeout 403" bug). Hence
 *       {@code shouldNotFilterAsyncDispatch() == false}: the trusted headers
 *       are still on the request, so the context is rebuilt identically.</li>
 *   <li>The context/MDC cleanup must NOT run on the first pass (the request
 *       is still async at that point). It is deferred until
 *       {@code request.isAsyncStarted()} is false — i.e. after the async
 *       cycle has fully completed.</li>
 * </ol>
 */
@Component
public class GatewayAuthenticationFilter extends OncePerRequestFilter {

    @Override
    protected boolean shouldNotFilterAsyncDispatch() {
        return false;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String userId   = request.getHeader("X-User-Id");
        String tenantId = request.getHeader("X-Tenant-Id");
        String role     = request.getHeader("X-User-Role");
        String traceId  = request.getHeader("X-Trace-Id");

        if (userId != null && tenantId != null) {
            MDC.put("userId",   userId);
            MDC.put("tenantId", tenantId);
            if (traceId != null) MDC.put("traceId", traceId);

            var auth = new UsernamePasswordAuthenticationToken(
                userId, null,
                role != null ? List.of(new SimpleGrantedAuthority(role)) : List.of()
            );
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        try {
            chain.doFilter(request, response);
        } finally {
            if (!request.isAsyncStarted()) {
                MDC.clear();
                SecurityContextHolder.clearContext();
            }
        }
    }
}
