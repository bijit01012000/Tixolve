package com.tixolve.notification.dto.ws;

import com.tixolve.notification.entity.Notification;
import com.tixolve.notification.entity.enums.NotificationType;

import java.time.Instant;
import java.util.UUID;

/** Payload pushed to the frontend over STOMP — mirrors the persisted Notification row. */
public record NotificationMessage(
        UUID             id,
        NotificationType type,
        String           message,
        String           relatedEntityId,
        Instant          createdAt
) {
    public static NotificationMessage from(Notification n) {
        return new NotificationMessage(n.getId(), n.getType(), n.getMessage(), n.getRelatedEntityId(), n.getCreatedAt());
    }
}
