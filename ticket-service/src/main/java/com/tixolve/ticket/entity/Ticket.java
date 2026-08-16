package com.tixolve.ticket.entity;

import com.tixolve.ticket.entity.enums.Priority;
import com.tixolve.ticket.entity.enums.TicketStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "tickets",
    indexes = {
        @Index(name = "idx_tickets_tenant_status",  columnList = "tenant_id, status"),
        @Index(name = "idx_tickets_tenant_created", columnList = "tenant_id, created_at")
    }
)
public class Ticket {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(updatable = false, nullable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    /** User ID of whoever opened the ticket — from X-User-Id gateway header */
    @Column(name = "creator_id", nullable = false, length = 36, updatable = false)
    private String creatorId;

    /** Agent UUID assigned to work this ticket. Null until assigned. */
    @Column(name = "assignee_id", length = 36)
    private String assigneeId;

    @Column(nullable = false, length = 500)
    private String subject;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TicketStatus status = TicketStatus.OPEN;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority priority;

    /** Set by chat-service on escalation (Phase 6). Null for manually created tickets. */
    @Column(name = "conversation_id")
    private UUID conversationId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private Long version;

    protected Ticket() {}

    public Ticket(String tenantId, String creatorId, String subject, String description, Priority priority) {
        this.tenantId    = tenantId;
        this.creatorId   = creatorId;
        this.subject     = subject;
        this.description = description;
        this.priority    = priority;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID         getId()             { return id; }
    public String       getTenantId()       { return tenantId; }
    public String       getCreatorId()      { return creatorId; }
    public String       getAssigneeId()     { return assigneeId; }
    public String       getSubject()        { return subject; }
    public String       getDescription()    { return description; }
    public TicketStatus getStatus()         { return status; }
    public Priority     getPriority()       { return priority; }
    public UUID         getConversationId() { return conversationId; }
    public Instant      getCreatedAt()      { return createdAt; }
    public Instant      getUpdatedAt()      { return updatedAt; }
    public Long         getVersion()        { return version; }

    public void setStatus(TicketStatus status)         { this.status = status; }
    public void setAssigneeId(String assigneeId)       { this.assigneeId = assigneeId; }
    public void setConversationId(UUID conversationId) { this.conversationId = conversationId; }
}
