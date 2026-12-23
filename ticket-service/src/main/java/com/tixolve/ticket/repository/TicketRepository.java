package com.tixolve.ticket.repository;

import com.tixolve.ticket.entity.Ticket;
import com.tixolve.ticket.entity.enums.TicketStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TicketRepository extends JpaRepository<Ticket, UUID> {

    Page<Ticket> findByTenantId(String tenantId, Pageable pageable);

    Page<Ticket> findByTenantIdAndStatus(String tenantId, TicketStatus status, Pageable pageable);

    Page<Ticket> findByTenantIdAndCreatorId(String tenantId, String creatorId, Pageable pageable);

    Page<Ticket> findByTenantIdAndCreatorIdAndStatus(
            String tenantId, String creatorId, TicketStatus status, Pageable pageable);

    /** Tenant-scoped lookup — prevents cross-tenant data access */
    Optional<Ticket> findByIdAndTenantId(UUID id, String tenantId);

    /**
     * Idempotency check for the chat.escalated consumer: at-least-once Kafka
     * delivery can redeliver the same escalation event. Since each conversation
     * escalates to at most one ticket, checking for an existing ticket by
     * conversationId is a natural, domain-specific dedup key — no generic
     * processed-events table needed here.
     */
    Optional<Ticket> findByConversationId(UUID conversationId);
}
