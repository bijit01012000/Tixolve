package com.tixolve.notification.service;

import com.tixolve.notification.dto.event.TicketCreatedEvent;
import com.tixolve.notification.dto.event.TicketStatusChangedEvent;
import com.tixolve.notification.entity.Notification;
import com.tixolve.notification.entity.enums.NotificationType;
import com.tixolve.notification.repository.NotificationRepository;
import com.tixolve.notification.repository.ProcessedEventRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

/**
 * Turns Kafka events into durable notification rows + a best-effort WebSocket
 * push. Idempotent: each handler first inserts the event's UUID into
 * processed_events in the SAME transaction as the notification write. Kafka's
 * at-least-once delivery means we may see an event twice (rebalance before
 * offset commit, producer retry); INSERT ... ON CONFLICT DO NOTHING on the
 * processed_events primary key turns a redelivery into a clean no-op.
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final NotificationPushService pushService;

    public NotificationService(NotificationRepository notificationRepository,
                               ProcessedEventRepository processedEventRepository,
                               NotificationPushService pushService) {
        this.notificationRepository = notificationRepository;
        this.processedEventRepository = processedEventRepository;
        this.pushService = pushService;
    }

    @Transactional
    public void handleTicketCreated(String eventId, TicketCreatedEvent event) {
        if (!tryMarkProcessed(eventId)) return;

        String message = event.sourceConversationId() != null
            ? "Your chat was escalated to ticket: " + event.subject()
            : "Ticket created: " + event.subject();

        Notification notification = notificationRepository.save(new Notification(
            event.tenantId(), event.userId(), NotificationType.TICKET_CREATED,
            message, event.ticketId().toString()));

        pushService.push(event.userId(), notification);
    }

    @Transactional
    public void handleTicketStatusChanged(String eventId, TicketStatusChangedEvent event) {
        if (!tryMarkProcessed(eventId)) return;

        if (event.creatorId() == null) {
            log.warn("ticket.status-changed event {} has no creatorId — cannot route notification", eventId);
            return;
        }

        String message = String.format("Ticket status changed: %s → %s", label(event.oldStatus()), label(event.newStatus()));

        Notification notification = notificationRepository.save(new Notification(
            event.tenantId(), event.creatorId(), NotificationType.TICKET_STATUS_CHANGED,
            message, event.ticketId().toString()));

        pushService.push(event.creatorId(), notification);
    }

    /** IN_PROGRESS -> "In progress" */
    private static String label(Object status) {
        String text = String.valueOf(status).replace('_', ' ').toLowerCase();
        return Character.toUpperCase(text.charAt(0)) + text.substring(1);
    }

    /** Returns true if this event has NOT been processed before (and marks it now). */
    private boolean tryMarkProcessed(String eventId) {
        if (processedEventRepository.claim(UUID.fromString(eventId)) == 1) return true;
        log.info("Event {} already processed - skipping duplicate", eventId);
        return false;
    }
}
