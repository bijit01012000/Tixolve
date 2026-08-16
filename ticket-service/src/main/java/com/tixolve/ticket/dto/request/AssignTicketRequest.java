package com.tixolve.ticket.dto.request;

import jakarta.validation.constraints.NotBlank;

public record AssignTicketRequest(
        @NotBlank(message = "Assignee ID is required")
        String assigneeId
) {}
