package com.tixolve.gateway.filter;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.UUID;

/**
 * Request/Response logging filter — runs on every request through the gateway.
 *
 * <p><b>Responsibilities:</b>
 * <ol>
 *   <li>Generates a {@code traceId} for each request (UUID, or propagates an
 *       existing one if sent by the client). Placed in MDC so every log line
 *       for this request automatically includes it.</li>
 *   <li>Logs inbound request: method, path, tenantId, userId.</li>
 *   <li>Logs outbound response: status code, duration in ms.</li>
 * </ol>
 *
 * <p><b>Why traceId on every log line?</b>
 * When debugging a production issue you need to find ALL log lines for one
 * request — across the gateway AND the downstream service that handled it.
 * The traceId is injected as the {@code X-Trace-Id} header so downstream
 * services can pick it up and include it in their own MDC. This lets you
 * run one grep across Loki/CloudWatch Logs to see the full request path.
 *
 * <p><b>INTERVIEW NOTE — MDC and reactive context:</b>
 * MDC is thread-local in traditional Servlet-based apps. In reactive (WebFlux)
 * apps, one request may execute on multiple threads via Reactor's scheduler.
 * We use {@code doOnSubscribe} and {@code doFinally} to set/clear MDC within
 * each reactive chain's execution scope to avoid context leaking between requests.
 */
@Component
public class RequestLoggingFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(RequestLoggingFilter.class);
    private static final String HEADER_TRACE_ID = "X-Trace-Id";

    @Override
    public int getOrder() {
        // Must be the FIRST filter to run so traceId is available to all subsequent filters
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        long startTime = Instant.now().toEpochMilli();

        // Use client-provided trace ID for distributed tracing continuity,
        // or generate a new one if this is the request origin
        String traceId = request.getHeaders().getFirst(HEADER_TRACE_ID);
        if (traceId == null || traceId.isBlank()) {
            traceId = UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        }

        final String finalTraceId = traceId;

        // Forward the traceId to downstream services
        ServerHttpRequest mutatedRequest = request.mutate()
                .header(HEADER_TRACE_ID, finalTraceId)
                .build();
        ServerWebExchange mutatedExchange = exchange.mutate().request(mutatedRequest).build();

        return chain.filter(mutatedExchange)
                .doOnSubscribe(sub -> {
                    MDC.put("traceId", finalTraceId);
                    // tenantId and userId are set by JwtClaimsExtractionFilter (runs later)
                    // They will be available on subsequent log lines in the chain
                    log.info("→ {} {} [traceId={}]",
                            request.getMethod(),
                            request.getURI().getPath(),
                            finalTraceId);
                })
                .doFinally(signalType -> {
                    HttpStatus status = (HttpStatus) mutatedExchange.getResponse().getStatusCode();
                    long duration = Instant.now().toEpochMilli() - startTime;
                    log.info("← {} {} {}ms [traceId={}]",
                            status != null ? status.value() : "?",
                            request.getURI().getPath(),
                            duration,
                            finalTraceId);
                    // Clear MDC to prevent leaking context to the next request on this thread
                    MDC.clear();
                });
    }
}
