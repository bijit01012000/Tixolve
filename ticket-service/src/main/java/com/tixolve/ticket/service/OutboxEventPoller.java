package com.tixolve.ticket.service;

import com.tixolve.ticket.entity.OutboxEvent;
import com.tixolve.ticket.repository.OutboxEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Polls the outbox_events table and publishes unpublished events to Kafka.
 *
 * INTERVIEW NOTE — Idempotency:
 *   If this poller publishes to Kafka and then crashes before calling
 *   markPublished(), the event will be republished on the next poll cycle.
 *   This is at-least-once delivery — intentional. Downstream consumers must
 *   be idempotent. We carry the outbox event's own UUID as a Kafka header
 *   ("eventId") so consumers can dedupe via a processed-events table without
 *   parsing it out of the business payload (which stays schema-pure per
 *   CLAUDE.md §6).
 *
 * INTERVIEW NOTE — Scalability:
 *   For high-throughput, replace this polling approach with Debezium (Kafka
 *   Connect CDC) reading the Postgres WAL directly. No polling overhead,
 *   sub-second latency. For this portfolio scale, 5-second polling is fine.
 */
@Component
public class OutboxEventPoller {

    private static final Logger log = LoggerFactory.getLogger(OutboxEventPoller.class);

    private final OutboxEventRepository outboxEventRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;

    public OutboxEventPoller(OutboxEventRepository outboxEventRepository,
                             KafkaTemplate<String, String> kafkaTemplate) {
        this.outboxEventRepository = outboxEventRepository;
        this.kafkaTemplate = kafkaTemplate;
    }

    @Scheduled(fixedDelay = 5000)
    @Transactional
    public void pollAndPublish() {
        List<OutboxEvent> pending = outboxEventRepository.findByPublishedFalseOrderByCreatedAtAsc();
        if (pending.isEmpty()) return;

        log.debug("Outbox poller: found {} unpublished event(s)", pending.size());

        for (OutboxEvent event : pending) {
            // Partition key = aggregateId: guarantees ordering for events on the
            // same ticket (e.g. two status changes always land in the same
            // partition and are consumed in order).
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
            outboxEventRepository.save(event);

            log.info("Outbox → Kafka [{}]: aggregateId={}, eventId={}",
                    event.getEventType(), event.getAggregateId(), event.getId());
        }
    }
}
