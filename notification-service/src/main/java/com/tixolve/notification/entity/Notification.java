package com.tixolve.notification.entity;

import com.tixolve.notification.entity.enums.NotificationType;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "notifications",
    indexes = {
        @Index(name = "idx_notifications_user_unread", columnList = "user_id, created_at")
    }
)
public class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "user_id", nullable = false, length = 36)
    private String userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private NotificationType type;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String message;

    @Column(name = "related_entity_id", length = 36)
    private String relatedEntityId;

    @Column(nullable = false)
    private boolean read = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }

    protected Notification() {}

    public Notification(String tenantId, String userId, NotificationType type,
                        String message, String relatedEntityId) {
        this.tenantId        = tenantId;
        this.userId          = userId;
        this.type             = type;
        this.message          = message;
        this.relatedEntityId  = relatedEntityId;
    }

    public UUID             getId()              { return id; }
    public String           getTenantId()        { return tenantId; }
    public String           getUserId()          { return userId; }
    public NotificationType getType()            { return type; }
    public String           getMessage()         { return message; }
    public String           getRelatedEntityId() { return relatedEntityId; }
    public boolean          isRead()             { return read; }
    public Instant          getCreatedAt()       { return createdAt; }
}
