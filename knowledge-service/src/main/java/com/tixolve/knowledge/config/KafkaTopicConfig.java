package com.tixolve.knowledge.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/** Declares the single topic knowledge-service produces (see CLAUDE.md §6). */
@Configuration
public class KafkaTopicConfig {

    @Bean
    public NewTopic documentIngestedTopic() {
        return TopicBuilder.name("document.ingested").partitions(3).replicas(1).build();
    }
}
