package com.tixolve.chat.entity;

import com.tixolve.chat.entity.enums.ConversationStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "conversations")
public class Conversation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(name = "user_id", nullable = false)
    private String userId;

    @Column
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ConversationStatus status = ConversationStatus.ACTIVE;

    @Column(name = "escalated_ticket_id")
    private String escalatedTicketId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public Conversation() {}

    public Conversation(String tenantId, String userId, String title) {
        this.tenantId = tenantId;
        this.userId   = userId;
        this.title    = title;
    }

    public UUID                getId()                  { return id; }
    public String              getTenantId()            { return tenantId; }
    public String              getUserId()              { return userId; }
    public String              getTitle()               { return title; }
    public ConversationStatus  getStatus()              { return status; }
    public String              getEscalatedTicketId()   { return escalatedTicketId; }
    public Instant             getCreatedAt()           { return createdAt; }
    public Instant             getUpdatedAt()           { return updatedAt; }

    public void setTitle(String title)                              { this.title = title; }
    public void setStatus(ConversationStatus status)                { this.status = status; }
    public void setEscalatedTicketId(String escalatedTicketId)      { this.escalatedTicketId = escalatedTicketId; }
    public void setUpdatedAt(Instant updatedAt)                     { this.updatedAt = updatedAt; }
}
