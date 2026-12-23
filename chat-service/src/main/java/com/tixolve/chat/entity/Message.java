package com.tixolve.chat.entity;

import com.tixolve.chat.entity.enums.MessageRole;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "messages")
public class Message {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "conversation_id", nullable = false)
    private UUID conversationId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MessageRole role;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    // JSONB column: [{chunkId, documentId, filename, chunkIndex, snippet}]
    // Stored as JSON for flexible schema evolution; read back as List<CitationRef>
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "source_chunks", columnDefinition = "jsonb")
    private List<CitationRef> sourceChunks;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Message() {}

    public Message(UUID conversationId, MessageRole role, String content,
                   List<CitationRef> sourceChunks) {
        this.conversationId = conversationId;
        this.role           = role;
        this.content        = content;
        this.sourceChunks   = sourceChunks;
    }

    public UUID             getId()             { return id; }
    public UUID             getConversationId() { return conversationId; }
    public MessageRole      getRole()           { return role; }
    public String           getContent()        { return content; }
    public List<CitationRef> getSourceChunks()  { return sourceChunks; }
    public Instant          getCreatedAt()      { return createdAt; }

    // Nested value object stored inline in the JSONB column
    public record CitationRef(
        String chunkId,
        String documentId,
        String filename,
        int    chunkIndex,
        String snippet      // excerpt shown in the citation popover; null on older rows
    ) {}
}
