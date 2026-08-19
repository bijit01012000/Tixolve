package com.tixolve.knowledge.config;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.concurrent.Executor;

/**
 * Custom Micrometer metrics not covered by Spring Boot's automatic HTTP/JVM/
 * datasource instrumentation — the RAG-specific signal CLAUDE.md §11 calls
 * out for this dashboard (ingestion queue depth). Embedding latency and
 * retrieval hit rate are registered directly in IngestionService/SearchService,
 * next to the code they measure, rather than centralized here.
 */
@Configuration
public class MetricsConfig {

    public MetricsConfig(MeterRegistry registry,
                          @Qualifier("ingestionExecutor") Executor ingestionExecutor) {
        if (ingestionExecutor instanceof ThreadPoolTaskExecutor tpte) {
            Gauge.builder("knowledge.ingestion.queue.depth", tpte,
                    exec -> exec.getThreadPoolExecutor().getQueue().size())
                .description("Ingestion jobs waiting for a free worker thread in ingestionExecutor")
                .register(registry);
        }
    }
}
