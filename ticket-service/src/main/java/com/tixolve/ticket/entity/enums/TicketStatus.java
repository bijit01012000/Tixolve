package com.tixolve.ticket.entity.enums;

/**
 * Ticket lifecycle states.
 *
 * Valid transitions (enforced in TicketService):
 *   OPEN        → IN_PROGRESS, ESCALATED, CLOSED
 *   IN_PROGRESS → RESOLVED, ESCALATED, OPEN
 *   RESOLVED    → CLOSED, OPEN (can be reopened)
 *   ESCALATED   → IN_PROGRESS, CLOSED
 *   CLOSED      → (terminal — no further transitions)
 */
public enum TicketStatus {
    OPEN,
    IN_PROGRESS,
    RESOLVED,
    CLOSED,
    ESCALATED
}
