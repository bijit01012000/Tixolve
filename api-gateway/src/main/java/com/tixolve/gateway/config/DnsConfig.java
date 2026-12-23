package com.tixolve.gateway.config;

import org.springframework.cloud.gateway.config.HttpClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;

/**
 * Keeps the gateway's DNS cache short.
 *
 * <p>Netty caches a lookup for as long as the DNS record allows, and Docker's DNS
 * allows 10 minutes. A restarted container usually gets a new IP, so without a cap
 * the gateway kept calling the old address and failed with "Connection refused"
 * until the entry expired. The same applies to ECS service discovery.
 */
@Configuration
public class DnsConfig {

    @Bean
    HttpClientCustomizer shortDnsCache() {
        return client -> client.resolver(spec -> spec
                .cacheMaxTimeToLive(Duration.ofSeconds(5))
                .cacheNegativeTimeToLive(Duration.ofSeconds(1)));
    }
}
