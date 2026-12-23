package com.tixolve.knowledge.service;

import com.tixolve.knowledge.entity.OutboxEvent;
import com.tixolve.knowledge.repository.OutboxEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

@Service
public class OutboxEventPoller {

    private static final Logger log = LoggerFactory.getLogger(OutboxEventPoller.class);

    private final OutboxEventRepository outboxRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public OutboxEventPoller(OutboxEventRepository outboxRepository,
                             KafkaTemplate<String, String> kafkaTemplate) {
        this.outboxRepository = outboxRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void pollAndPublish() {
        List<OutboxEvent> pending = outboxRepository.findByPublishedFalseOrderByCreatedAtAsc();
        for (OutboxEvent event : pending) {
            Message<String> message = MessageBuilder
                .withPayload(event.getPayload())
                .setHeader(KafkaHeaders.TOPIC, event.getEventType())
                .setHeader(KafkaHeaders.KEY, event.getAggregateId())
                .setHeader("eventId", event.getId().toString())
                .build();

            // Wait for the broker's ack before marking the row published. send() is
            // async: marking first would lose the event if the send then failed.
            // On failure, stop: later events stay queued, so order is preserved.
            try {
                kafkaTemplate.send(message).get(10, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (ExecutionException | TimeoutException e) {
                log.warn("Outbox publish failed for eventId={}, will retry: {}", event.getId(), e.toString());
                return;
            }

            event.markPublished();
            outboxRepository.save(event);

            log.info("Outbox → Kafka [{}]: aggregateId={}, eventId={}",
                    event.getEventType(), event.getAggregateId(), event.getId());
        }
    }
}
