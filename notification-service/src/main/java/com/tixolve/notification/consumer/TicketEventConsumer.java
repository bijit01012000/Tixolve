package com.tixolve.notification.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.notification.dto.event.TicketCreatedEvent;
import com.tixolve.notification.dto.event.TicketStatusChangedEvent;
import com.tixolve.notification.service.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

/**
 * Consumes the two topics this service is a documented consumer of
 * (CLAUDE.md §6): ticket.created and ticket.status-changed. No inbound REST —
 * Kafka is the only way data enters this service.
 */
@Component
public class TicketEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(TicketEventConsumer.class);

    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public TicketEventConsumer(NotificationService notificationService, ObjectMapper objectMapper) {
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "ticket.created", groupId = "notification-service")
    public void onTicketCreated(@Payload String payload, @Header("eventId") String eventId) {
        try {
            TicketCreatedEvent event = objectMapper.readValue(payload, TicketCreatedEvent.class);
            notificationService.handleTicketCreated(eventId, event);
        } catch (Exception e) {
            log.error("Failed to process ticket.created event [eventId={}]: {}", eventId, e.getMessage(), e);
        }
    }

    @KafkaListener(topics = "ticket.status-changed", groupId = "notification-service")
    public void onTicketStatusChanged(@Payload String payload, @Header("eventId") String eventId) {
        try {
            TicketStatusChangedEvent event = objectMapper.readValue(payload, TicketStatusChangedEvent.class);
            notificationService.handleTicketStatusChanged(eventId, event);
        } catch (Exception e) {
            log.error("Failed to process ticket.status-changed event [eventId={}]: {}", eventId, e.getMessage(), e);
        }
    }
}
