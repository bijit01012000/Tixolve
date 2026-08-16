package com.tixolve.chat.consumer;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.chat.dto.event.DocumentIngestedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Component;

/**
 * Consumes document.ingested events. chat-service is a documented consumer
 * of this topic per CLAUDE.md §6, but has no cache to invalidate today —
 * RAG context is fetched fresh from knowledge-service on every chat turn.
 * This is a deliberate stub: the consumer group exists so that adding a
 * retrieval cache later is a logic change here, not a new wiring exercise.
 */
@Component
public class DocumentIngestedConsumer {

    private static final Logger log = LoggerFactory.getLogger(DocumentIngestedConsumer.class);

    private final ObjectMapper objectMapper;

    public DocumentIngestedConsumer(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @KafkaListener(topics = "document.ingested", groupId = "chat-service")
    public void onDocumentIngested(@Payload String payload, @Header("eventId") String eventId) {
        try {
            DocumentIngestedEvent event = objectMapper.readValue(payload, DocumentIngestedEvent.class);
            log.info("document.ingested received [eventId={}]: documentId={}, tenantId={}, chunkCount={}",
                    eventId, event.documentId(), event.tenantId(), event.chunkCount());
        } catch (Exception e) {
            log.error("Failed to process document.ingested event [eventId={}]: {}", eventId, e.getMessage(), e);
        }
    }
}
