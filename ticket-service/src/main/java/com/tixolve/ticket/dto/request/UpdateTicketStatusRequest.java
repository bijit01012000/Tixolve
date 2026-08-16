package com.tixolve.ticket.dto.request;

import com.tixolve.ticket.entity.enums.TicketStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateTicketStatusRequest(
        @NotNull(message = "New status is required")
        TicketStatus newStatus
) {}
