package com.tixolve.chat.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.chat.dto.event.TicketCreatedEvent;
import com.tixolve.chat.entity.Conversation;
import com.tixolve.chat.entity.enums.ConversationStatus;
import com.tixolve.chat.repository.ConversationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Consumes ticket.created events to close the loop on chat escalation: when
 * ticket-service creates a ticket from our chat.escalated event, it echoes
 * back sourceConversationId in the payload. We match on that field and write
 * the resulting ticketId onto the conversation so the frontend can link
 * "this chat became ticket #X".
 *
 * chat-service is a documented consumer of ticket.created (CLAUDE.md §6) —
 * this consumer is also where any other ticket.created handling would live,
 * though today it only reacts when sourceConversationId is present.
 *
 * INTERVIEW NOTE — Idempotency: setting escalatedTicketId to the same value
 * twice on redelivery is a no-op. No dedup table needed; the write is
 * naturally idempotent.
 */
@Component
public class TicketCreatedConsumer {

    private static final Logger log = LoggerFactory.getLogger(TicketCreatedConsumer.class);

    private final ConversationRepository conversationRepository;
    private final ObjectMapper objectMapper;

    public TicketCreatedConsumer(ConversationRepository conversationRepository, ObjectMapper objectMapper) {
        this.conversationRepository = conversationRepository;
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "ticket.created", groupId = "chat-service")
    @Transactional
    public void onTicketCreated(@Payload String payload, @Header("eventId") String eventId) {
        try {
            TicketCreatedEvent event = objectMapper.readValue(payload, TicketCreatedEvent.class);
            if (event.sourceConversationId() == null) {
                return; // manually created ticket — not from a chat escalation, nothing to link
            }

            conversationRepository.findByIdAndTenantId(event.sourceConversationId(), event.tenantId())
                .ifPresentOrElse(conv -> {
                    conv.setEscalatedTicketId(event.ticketId().toString());
                    conv.setUpdatedAt(Instant.now());
                    conversationRepository.save(conv);
                    log.info("Linked ticket {} to conversation {} [eventId={}]",
                            event.ticketId(), event.sourceConversationId(), eventId);
                }, () -> log.warn("ticket.created references unknown conversation {} [eventId={}]",
                        event.sourceConversationId(), eventId));

        } catch (Exception e) {
            log.error("Failed to process ticket.created event [eventId={}]: {}", eventId, e.getMessage(), e);
        }
    }
}
