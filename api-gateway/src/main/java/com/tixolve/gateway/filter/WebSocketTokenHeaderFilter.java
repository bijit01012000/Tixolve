package com.tixolve.gateway.filter;

import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import reactor.core.publisher.Mono;

/**
 * Promotes a query-param access token to a Bearer Authorization header — but ONLY
 * for the WebSocket handshake route ({@code /ws/**}).
 *
 * <p><b>Why this exists:</b> The browser WebSocket / SockJS handshake cannot set
 * custom HTTP headers, so a SPA can't attach {@code Authorization: Bearer <jwt>}
 * to the upgrade request the way it does for normal fetch/XHR calls. RFC 6750 §2.3
 * defines the URI query parameter as an alternative token transport for exactly
 * this situation. The frontend connects to {@code /ws?access_token=<jwt>}; this
 * filter copies that token into the Authorization header so the standard OAuth2
 * resource-server chain (and {@link JwtClaimsExtractionFilter}) can validate it
 * and inject the trusted {@code X-User-Id} / {@code X-Tenant-Id} headers exactly
 * as for every other route.
 *
 * <p><b>Scope & trade-off:</b> Query-param tokens can leak into access logs, so we
 * deliberately restrict this to the {@code /ws} path only — all REST routes remain
 * header-only. Access tokens are short-lived and the WS handshake is a single
 * request, which keeps the exposure minimal.
 *
 * <p><b>Ordering:</b> {@link Ordered#HIGHEST_PRECEDENCE} so it runs before Spring
 * Security's authentication filter, which reads the header we set here.
 */
@Component
public class WebSocketTokenHeaderFilter implements WebFilter, Ordered {

    private static final String WS_PATH_PREFIX = "/ws";
    private static final String TOKEN_PARAM    = "access_token";

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, WebFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();

        boolean isWsHandshake = request.getPath().value().startsWith(WS_PATH_PREFIX);
        boolean hasAuthHeader = request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION);

        if (isWsHandshake && !hasAuthHeader) {
            String token = request.getQueryParams().getFirst(TOKEN_PARAM);
            if (token != null && !token.isBlank()) {
                ServerHttpRequest mutated = request.mutate()
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .build();
                return chain.filter(exchange.mutate().request(mutated).build());
            }
        }

        return chain.filter(exchange);
    }
}
