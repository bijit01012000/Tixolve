package com.tixolve.ticket.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.ticket.dto.event.ChatEscalatedPayload;
import com.tixolve.ticket.service.TicketService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

/**
 * Consumes chat.escalated events (produced by chat-service) and creates a
 * support ticket, linking it back to the originating conversation.
 *
 * Consumer group "ticket-service" — set in application.yml — ensures each
 * event is processed exactly once per logical consumer, with Kafka handling
 * partition rebalancing if this service scales to multiple instances.
 */
@Component
public class EscalationEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(EscalationEventConsumer.class);

    private final TicketService ticketService;
    private final ObjectMapper objectMapper;

    public EscalationEventConsumer(TicketService ticketService, ObjectMapper objectMapper) {
        this.ticketService = ticketService;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "chat.escalated", groupId = "ticket-service")
    public void onChatEscalated(@Payload String payload, @Header("eventId") String eventId) {
        try {
            ChatEscalatedPayload event = objectMapper.readValue(payload, ChatEscalatedPayload.class);
            log.info("Received chat.escalated [eventId={}] for conversation {}", eventId, event.conversationId());

            ticketService.createFromEscalation(
                    event.conversationId(), event.tenantId(), event.userId(), event.summary());
        } catch (Exception e) {
            // Not rethrown deliberately: a poison-pill message shouldn't block the
            // partition forever. In production this would route to a dead-letter
            // topic (Spring Kafka's DeadLetterPublishingRecoverer) for inspection.
            log.error("Failed to process chat.escalated event [eventId={}]: {}", eventId, e.getMessage(), e);
        }
    }
}
