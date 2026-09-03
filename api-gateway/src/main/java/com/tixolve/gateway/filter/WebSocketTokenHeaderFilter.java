package com.tixolve.gateway.filter;

import java.net.URI;

import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.web.server.WebFilter;
import org.springframework.web.server.WebFilterChain;
import org.springframework.web.util.UriComponentsBuilder;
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
                        // Strip the query token after promoting it. Two reasons:
                        //  1. Spring Security's bearer converter rejects requests
                        //     carrying BOTH a header token and a URI token
                        //     ("Found multiple bearer tokens") — and it resolves
                        //     the query param unconditionally, so no config can
                        //     allow the pair.
                        //  2. Defense-in-depth: the token must not be forwarded
                        //     downstream in the URL (query strings leak into
                        //     access logs on every hop).
                        .uri(stripQueryParam(request.getURI(), TOKEN_PARAM))
                        .build();
                return chain.filter(exchange.mutate().request(mutated).build());
            }
        }

        return chain.filter(exchange);
    }

    private URI stripQueryParam(URI uri, String name) {
        MultiValueMap<String, String> params =
                UriComponentsBuilder.fromUri(uri).build(true).getQueryParams();
        if (!params.containsKey(name)) {
            return uri;
        }
        MultiValueMap<String, String> stripped = new LinkedMultiValueMap<>(params);
        stripped.remove(name);
        return UriComponentsBuilder.fromUri(uri)
                .replaceQueryParams(stripped)
                .build(true)
                .toUri();
    }
}
