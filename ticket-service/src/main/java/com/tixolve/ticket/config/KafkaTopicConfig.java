package com.tixolve.ticket.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/**
 * Declares the topics ticket-service produces. Topic ownership follows the
 * producer: the service that writes to a topic is the one that declares its
 * partition count and replication factor here, rather than relying on Kafka's
 * auto-create-topics default (disabled cluster-wide — see docker-compose.yml).
 *
 * partitions=3 gives room for parallel consumers in each consumer group.
 * replicas=1 because this is a single-broker local dev cluster — production
 * would use replicas=3 for fault tolerance (an always-on cost noted, not paid here).
 */
@Configuration
public class KafkaTopicConfig {

    @Bean
    public NewTopic ticketCreatedTopic() {
        return TopicBuilder.name("ticket.created").partitions(3).replicas(1).build();
    }

    @Bean
    public NewTopic ticketStatusChangedTopic() {
        return TopicBuilder.name("ticket.status-changed").partitions(3).replicas(1).build();
    }
}
