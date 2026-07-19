package com.tixolve.auth.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * OpenAPI / Swagger documentation configuration.
 *
 * <p>Swagger UI is available at: {@code http://localhost:8081/swagger-ui.html}
 * OpenAPI JSON spec at:          {@code http://localhost:8081/v3/api-docs}
 *
 * <p>Every controller and endpoint in this service has {@code @Operation} and
 * {@code @ApiResponse} annotations for complete auto-generated documentation.
 *
 * <p><b>INTERVIEW NOTE:</b> OpenAPI docs on every service is a Phase 1 requirement
 * (from CLAUDE.md §13). It demonstrates API-first thinking and makes the service
 * usable by other developers without reading the source code.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI openAPI() {
        final String securitySchemeName = "bearerAuth";

        return new OpenAPI()
                .info(new Info()
                        .title("Tixolve Auth Service API")
                        .description("""
                                App-level user and tenant metadata service.

                                **Security model:** This service is behind the api-gateway.
                                In production, pass a Keycloak Bearer token through the gateway.
                                For direct local testing, the gateway headers (X-User-Id, X-Tenant-Id,
                                X-User-Role) can be set manually.
                                """)
                        .version("1.0.0"))
                // Document the Bearer token scheme so Swagger UI shows an Authorize button
                .addSecurityItem(new SecurityRequirement().addList(securitySchemeName))
                .components(new Components()
                        .addSecuritySchemes(securitySchemeName, new SecurityScheme()
                                .name(securitySchemeName)
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")));
    }
}
