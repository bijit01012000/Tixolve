package com.tixolve.ticket;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Ticket service — owns the support ticket lifecycle.
 *
 * @EnableScheduling activates the outbox event poller (@Scheduled in OutboxEventPoller).
 * Without this annotation, @Scheduled methods are silently ignored.
 */
@SpringBootApplication
@EnableScheduling
public class TicketServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(TicketServiceApplication.class, args);
    }
}
