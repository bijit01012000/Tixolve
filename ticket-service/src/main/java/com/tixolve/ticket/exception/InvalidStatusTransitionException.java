package com.tixolve.ticket.exception;

import com.tixolve.ticket.entity.enums.TicketStatus;

public class InvalidStatusTransitionException extends RuntimeException {
    public InvalidStatusTransitionException(TicketStatus from, TicketStatus to) {
        super("Invalid status transition: " + from + " → " + to);
    }
}
