package com.tixolve.ticket.dto.request;

import com.tixolve.ticket.entity.enums.Priority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateTicketRequest(

        @NotBlank(message = "Subject is required")
        @Size(max = 500, message = "Subject must be 500 characters or fewer")
        String subject,

        @Size(max = 10000, message = "Description must be 10,000 characters or fewer")
        String description,

        @NotNull(message = "Priority is required")
        Priority priority
) {}
