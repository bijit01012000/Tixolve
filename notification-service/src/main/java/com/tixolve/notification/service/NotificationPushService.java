package com.tixolve.notification.service;

import com.tixolve.notification.dto.ws.NotificationMessage;
import com.tixolve.notification.entity.Notification;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class NotificationPushService {

    private static final Logger log = LoggerFactory.getLogger(NotificationPushService.class);

    private final SimpMessagingTemplate messagingTemplate;

    public NotificationPushService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * Best-effort real-time push. If the user has no active WebSocket session,
     * this is a silent no-op — the notification row in Postgres is the durable
     * record; the frontend can reconcile on next reconnect/refresh via a future
     * read API. We don't fail the Kafka consumer over a missing WS session.
     */
    public void push(String userId, Notification notification) {
        try {
            messagingTemplate.convertAndSendToUser(
                userId, "/queue/notifications", NotificationMessage.from(notification));
        } catch (Exception e) {
            log.warn("WebSocket push failed for user {}: {}", userId, e.getMessage());
        }
    }
}
