package com.tixolve.ticket.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.ticket.dto.event.TicketCreatedPayload;
import com.tixolve.ticket.dto.event.TicketStatusChangedPayload;
import com.tixolve.ticket.dto.request.AssignTicketRequest;
import com.tixolve.ticket.dto.request.CreateTicketRequest;
import com.tixolve.ticket.dto.request.UpdateTicketStatusRequest;
import com.tixolve.ticket.dto.response.TicketEventResponse;
import com.tixolve.ticket.dto.response.TicketResponse;
import com.tixolve.ticket.entity.OutboxEvent;
import com.tixolve.ticket.entity.Ticket;
import com.tixolve.ticket.entity.TicketEvent;
import com.tixolve.ticket.entity.enums.Priority;
import com.tixolve.ticket.entity.enums.TicketStatus;
import com.tixolve.ticket.exception.InvalidStatusTransitionException;
import com.tixolve.ticket.exception.TicketNotFoundException;
import com.tixolve.ticket.repository.OutboxEventRepository;
import com.tixolve.ticket.repository.TicketEventRepository;
import com.tixolve.ticket.repository.TicketRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class TicketService {

    private static final Logger log = LoggerFactory.getLogger(TicketService.class);

    /**
     * Valid status transitions.
     * Enforced here in the service — not in the entity (entities don't contain business rules)
     * and not in the DB (check constraints only validate known values, not sequences).
     *
     * INTERVIEW NOTE: CLOSED is intentionally terminal. If a customer reopens a
     * closed issue, the agent creates a new ticket with a reference to the old one
     * rather than reopening. This preserves the audit trail and SLA metrics.
     */
    private static final Map<TicketStatus, EnumSet<TicketStatus>> VALID_TRANSITIONS = Map.of(
            TicketStatus.OPEN,        EnumSet.of(TicketStatus.IN_PROGRESS, TicketStatus.ESCALATED, TicketStatus.CLOSED),
            TicketStatus.IN_PROGRESS, EnumSet.of(TicketStatus.RESOLVED, TicketStatus.ESCALATED, TicketStatus.OPEN),
            TicketStatus.RESOLVED,    EnumSet.of(TicketStatus.CLOSED, TicketStatus.OPEN),
            TicketStatus.ESCALATED,   EnumSet.of(TicketStatus.IN_PROGRESS, TicketStatus.CLOSED),
            TicketStatus.CLOSED,      EnumSet.noneOf(TicketStatus.class)
    );

    private final TicketRepository      ticketRepository;
    private final OutboxEventRepository outboxEventRepository;
    private final TicketEventRepository ticketEventRepository;
    private final ObjectMapper          objectMapper;

    public TicketService(TicketRepository ticketRepository,
                         OutboxEventRepository outboxEventRepository,
                         TicketEventRepository ticketEventRepository,
                         ObjectMapper objectMapper) {
        this.ticketRepository      = ticketRepository;
        this.outboxEventRepository = outboxEventRepository;
        this.ticketEventRepository = ticketEventRepository;
        this.objectMapper          = objectMapper;
    }

    /**
     * Creates a ticket and atomically writes an outbox event in the same DB transaction.
     *
     * INTERVIEW NOTE — Why not publish to Kafka directly here?
     * If we publish to Kafka after the DB commit and the app crashes in between,
     * the ticket is saved but the event is lost — the dual-write problem.
     * With the outbox pattern, the event is either committed with the ticket or not at all.
     * The OutboxEventPoller handles the eventual Kafka publish separately.
     */
    @Transactional
    public TicketResponse createTicket(CreateTicketRequest request, String userId, String tenantId) {
        Ticket ticket = new Ticket(tenantId, userId, request.subject(), request.description(), request.priority());
        ticketRepository.save(ticket);

        outboxEventRepository.save(new OutboxEvent(
                ticket.getId().toString(),
                "Ticket",
                "ticket.created",
                toJson(new TicketCreatedPayload(ticket.getId(), tenantId, userId, request.subject(), request.priority(), null))
        ));
        ticketEventRepository.save(new TicketEvent(ticket.getId(), "CREATED", userId, null, TicketStatus.OPEN.name()));

        return TicketResponse.from(ticket);
    }

    /**
     * Creates a ticket from a chat.escalated Kafka event.
     *
     * INTERVIEW NOTE — Idempotency: Kafka's at-least-once delivery means this
     * consumer may see the same event more than once (e.g. a rebalance before
     * offset commit). We short-circuit on an existing ticket for the same
     * conversationId rather than relying on a generic dedup table — the
     * one-ticket-per-conversation invariant IS the idempotency key here.
     */
    @Transactional
    public void createFromEscalation(UUID conversationId, String tenantId, String userId, String summary) {
        if (ticketRepository.findByConversationId(conversationId).isPresent()) {
            log.info("Ticket already exists for conversation {} — skipping duplicate escalation event", conversationId);
            return;
        }

        String subject = "Chat escalation: " + truncate(summary, 80);
        Ticket ticket = new Ticket(tenantId, userId, subject, summary, Priority.MEDIUM);
        ticket.setConversationId(conversationId);
        ticketRepository.save(ticket);

        outboxEventRepository.save(new OutboxEvent(
                ticket.getId().toString(),
                "Ticket",
                "ticket.created",
                toJson(new TicketCreatedPayload(
                        ticket.getId(), tenantId, userId, subject, Priority.MEDIUM, conversationId))
        ));
        ticketEventRepository.save(new TicketEvent(ticket.getId(), "ESCALATED_FROM_CHAT", userId, null, TicketStatus.OPEN.name()));

        log.info("Ticket {} created from escalated conversation {}", ticket.getId(), conversationId);
    }

    private String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max) + "...";
    }

    /** Agents and admins see the whole tenant; everyone else only their own tickets. */
    public Page<TicketResponse> listTickets(String tenantId, String userId, boolean staff,
                                            TicketStatus status, Pageable pageable) {
        Page<Ticket> page;
        if (staff) {
            page = (status != null)
                    ? ticketRepository.findByTenantIdAndStatus(tenantId, status, pageable)
                    : ticketRepository.findByTenantId(tenantId, pageable);
        } else {
            page = (status != null)
                    ? ticketRepository.findByTenantIdAndCreatorIdAndStatus(tenantId, userId, status, pageable)
                    : ticketRepository.findByTenantIdAndCreatorId(tenantId, userId, pageable);
        }
        return page.map(TicketResponse::from);
    }

    public TicketResponse getTicket(UUID id, String tenantId, String userId, boolean staff) {
        return TicketResponse.from(loadVisible(id, tenantId, userId, staff));
    }

    /** Audit timeline, oldest first. */
    public List<TicketEventResponse> getEvents(UUID id, String tenantId, String userId, boolean staff) {
        loadVisible(id, tenantId, userId, staff);
        return ticketEventRepository.findByTicketIdOrderByOccurredAtAsc(id).stream()
                .map(TicketEventResponse::from)
                .toList();
    }

    /** 404, not 403, for someone else's ticket: a 403 would confirm that the ID exists. */
    private Ticket loadVisible(UUID id, String tenantId, String userId, boolean staff) {
        return ticketRepository.findByIdAndTenantId(id, tenantId)
                .filter(t -> staff || t.getCreatorId().equals(userId))
                .orElseThrow(() -> new TicketNotFoundException(id));
    }

    @Transactional
    public TicketResponse updateStatus(UUID id, UpdateTicketStatusRequest request,
                                       String changedBy, String tenantId) {
        Ticket ticket = ticketRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new TicketNotFoundException(id));

        TicketStatus oldStatus = ticket.getStatus();
        TicketStatus newStatus = request.newStatus();

        if (!VALID_TRANSITIONS.get(oldStatus).contains(newStatus)) {
            throw new InvalidStatusTransitionException(oldStatus, newStatus);
        }

        ticket.setStatus(newStatus);
        ticketRepository.saveAndFlush(ticket); // flush so the response has the new version and updatedAt

        // Outbox event — same transaction as the status update
        outboxEventRepository.save(new OutboxEvent(
                id.toString(),
                "Ticket",
                "ticket.status-changed",
                toJson(new TicketStatusChangedPayload(id, oldStatus, newStatus, changedBy, tenantId, ticket.getCreatorId()))
        ));

        // Audit log entry
        ticketEventRepository.save(new TicketEvent(id, "STATUS_CHANGED", changedBy, oldStatus.name(), newStatus.name()));

        return TicketResponse.from(ticket);
    }

    @Transactional
    public TicketResponse assignTicket(UUID id, AssignTicketRequest request,
                                       String changedBy, String tenantId) {
        Ticket ticket = ticketRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new TicketNotFoundException(id));
        String previous = ticket.getAssigneeId();
        ticket.setAssigneeId(request.assigneeId());
        ticketRepository.saveAndFlush(ticket);
        ticketEventRepository.save(new TicketEvent(id, "ASSIGNED", changedBy, previous, request.assigneeId()));
        return TicketResponse.from(ticket);
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (JsonProcessingException e) {
            throw new RuntimeException("Failed to serialize outbox payload", e);
        }
    }
}
