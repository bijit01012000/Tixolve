package com.tixolve.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * API Gateway — entry point for the Tixolve platform.
 *
 * <p>This service sits at the edge of the architecture. Every client request
 * passes through here before reaching any downstream service. Responsibilities:
 * <ul>
 *   <li>JWT validation against Keycloak JWKS (Spring Security OAuth2 Resource Server)</li>
 *   <li>Route traffic to the correct microservice</li>
 *   <li>Inject trusted headers (X-User-Id, X-Tenant-Id, X-User-Role) downstream</li>
 *   <li>Redis-backed rate limiting (sliding window, per user)</li>
 *   <li>CORS — handled here once, NOT in each downstream service</li>
 * </ul>
 *
 * <p><b>INTERVIEW NOTE — Trust boundary:</b> Downstream services do NOT validate
 * JWTs themselves. They trust the headers injected by this gateway. This is the
 * same pattern as AWS ALB + Cognito or Istio sidecar mTLS. The downside: if
 * someone bypasses the gateway on the internal network, there is no second
 * authentication layer. In production, network policy / security groups ensure
 * only the gateway can reach downstream service ports.
 *
 * <p><b>WebFlux note:</b> This service uses Spring WebFlux (reactive, non-blocking).
 * Do NOT add spring-boot-starter-web — it conflicts with WebFlux.
 */
@SpringBootApplication
public class ApiGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(ApiGatewayApplication.class, args);
    }
}
