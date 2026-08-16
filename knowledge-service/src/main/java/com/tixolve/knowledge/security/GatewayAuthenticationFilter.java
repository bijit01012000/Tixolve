package com.tixolve.knowledge.security;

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

@Component
public class GatewayAuthenticationFilter extends OncePerRequestFilter {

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
            MDC.clear();
            SecurityContextHolder.clearContext();
        }
    }
}
