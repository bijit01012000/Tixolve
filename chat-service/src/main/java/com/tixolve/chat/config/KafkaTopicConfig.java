package com.tixolve.chat.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/** Declares the single topic chat-service produces (see CLAUDE.md §6). */
@Configuration
public class KafkaTopicConfig {

    @Bean
    public NewTopic chatEscalatedTopic() {
        return TopicBuilder.name("chat.escalated").partitions(3).replicas(1).build();
    }
}
