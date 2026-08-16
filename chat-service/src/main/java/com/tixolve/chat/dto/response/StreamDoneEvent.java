package com.tixolve.chat.dto.response;

import java.util.List;
import java.util.UUID;

// Sent as the final SSE event (name="done") when streaming is complete.
// Carries the saved message ID, all citation references, and escalation flag.
public record StreamDoneEvent(
    UUID                           messageId,
    List<MessageResponse.CitationRef> citations,
    boolean                        escalated,
    String                         escalatedTicketId
) {}
