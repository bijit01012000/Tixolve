package com.tixolve.chat.dto.event;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.UUID;

/**
 * Consumer-side deserialization target for the document.ingested Kafka topic
 * (produced by knowledge-service). chat-service is a documented consumer per
 * CLAUDE.md §6; today it only logs the event for observability. Future use:
 * invalidate any per-tenant retrieval cache once one exists.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record DocumentIngestedEvent(
        UUID documentId,
        String tenantId,
        int chunkCount
) {}
