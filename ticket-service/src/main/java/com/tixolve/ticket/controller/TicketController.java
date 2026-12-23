package com.tixolve.ticket.controller;

import com.tixolve.ticket.dto.request.AssignTicketRequest;
import com.tixolve.ticket.dto.request.CreateTicketRequest;
import com.tixolve.ticket.dto.request.UpdateTicketStatusRequest;
import com.tixolve.ticket.dto.response.TicketEventResponse;
import com.tixolve.ticket.dto.response.TicketResponse;
import com.tixolve.ticket.entity.enums.TicketStatus;
import com.tixolve.ticket.exception.ErrorResponse;
import com.tixolve.ticket.service.TicketService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/tickets")
@Tag(name = "Tickets", description = "Support ticket lifecycle management")
public class TicketController {

    private final TicketService ticketService;

    public TicketController(TicketService ticketService) {
        this.ticketService = ticketService;
    }

    @PostMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Create a support ticket",
            description = "Creates a ticket and atomically writes an outbox event for Kafka delivery.")
    @ApiResponse(responseCode = "201", description = "Ticket created")
    @ApiResponse(responseCode = "400", description = "Validation error",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    public ResponseEntity<TicketResponse> create(
            @RequestBody @Valid CreateTicketRequest request,
            @RequestHeader("X-User-Id")   String userId,
            @RequestHeader("X-Tenant-Id") String tenantId) {

        TicketResponse ticket = ticketService.createTicket(request, userId, tenantId);

        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(ticket.id()).toUri();
        return ResponseEntity.created(location).body(ticket);
    }

    @GetMapping
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "List tickets for the current tenant",
            description = "Paginated. Optionally filter by status.")
    public ResponseEntity<Page<TicketResponse>> list(
            @RequestHeader("X-User-Id")   String userId,
            @RequestHeader("X-Tenant-Id") String tenantId,
            Authentication auth,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(defaultValue = "0")  int page,
            @RequestParam(defaultValue = "20") int size) {

        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by(Sort.Direction.DESC, "createdAt"));
        return ResponseEntity.ok(ticketService.listTickets(tenantId, userId, isStaff(auth), status, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get a ticket by ID")
    @ApiResponse(responseCode = "404", description = "Ticket not found",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    public ResponseEntity<TicketResponse> get(
            @PathVariable UUID id,
            @RequestHeader("X-User-Id")   String userId,
            @RequestHeader("X-Tenant-Id") String tenantId,
            Authentication auth) {

        return ResponseEntity.ok(ticketService.getTicket(id, tenantId, userId, isStaff(auth)));
    }

    @GetMapping("/{id}/events")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get a ticket's audit timeline, oldest first")
    public ResponseEntity<List<TicketEventResponse>> events(
            @PathVariable UUID id,
            @RequestHeader("X-User-Id")   String userId,
            @RequestHeader("X-Tenant-Id") String tenantId,
            Authentication auth) {

        return ResponseEntity.ok(ticketService.getEvents(id, tenantId, userId, isStaff(auth)));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    @Operation(summary = "Update ticket status",
            description = "Validates the transition, updates status, writes outbox + audit event atomically.")
    @ApiResponse(responseCode = "400", description = "Invalid status transition",
            content = @Content(schema = @Schema(implementation = ErrorResponse.class)))
    public ResponseEntity<TicketResponse> updateStatus(
            @PathVariable UUID id,
            @RequestBody @Valid UpdateTicketStatusRequest request,
            @RequestHeader("X-User-Id")   String changedBy,
            @RequestHeader("X-Tenant-Id") String tenantId) {

        return ResponseEntity.ok(ticketService.updateStatus(id, request, changedBy, tenantId));
    }

    @PostMapping("/{id}/assign")
    @PreAuthorize("hasAnyRole('AGENT', 'ADMIN')")
    @Operation(summary = "Assign a ticket to an agent")
    public ResponseEntity<TicketResponse> assign(
            @PathVariable UUID id,
            @RequestBody @Valid AssignTicketRequest request,
            @RequestHeader("X-User-Id")   String changedBy,
            @RequestHeader("X-Tenant-Id") String tenantId) {

        return ResponseEntity.ok(ticketService.assignTicket(id, request, changedBy, tenantId));
    }

    private static boolean isStaff(Authentication auth) {
        return auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_AGENT") || a.getAuthority().equals("ROLE_ADMIN"));
    }
}
