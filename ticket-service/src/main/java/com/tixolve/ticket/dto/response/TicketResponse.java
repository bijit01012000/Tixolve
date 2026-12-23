package com.tixolve.ticket.dto.response;

import com.tixolve.ticket.entity.Ticket;
import com.tixolve.ticket.entity.enums.Priority;
import com.tixolve.ticket.entity.enums.TicketStatus;

import java.time.Instant;
import java.util.UUID;

public record TicketResponse(
        UUID         id,
        String       tenantId,
        String       creatorId,
        String       assigneeId,
        String       subject,
        String       description,
        TicketStatus status,
        Priority     priority,
        UUID         conversationId,
        Instant      createdAt,
        Instant      updatedAt,
        Long         version
) {
    public static TicketResponse from(Ticket ticket) {
        return new TicketResponse(
                ticket.getId(),
                ticket.getTenantId(),
                ticket.getCreatorId(),
                ticket.getAssigneeId(),
                ticket.getSubject(),
                ticket.getDescription(),
                ticket.getStatus(),
                ticket.getPriority(),
                ticket.getConversationId(),
                ticket.getCreatedAt(),
                ticket.getUpdatedAt(),
                ticket.getVersion()
        );
    }
}
