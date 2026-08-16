package com.tixolve.knowledge.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_chunks")
public class DocumentChunk {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Column(name = "chunk_index", nullable = false)
    private int chunkIndex;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "source_page")
    private Integer sourcePage;

    @Column(name = "token_estimate")
    private Integer tokenEstimate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public DocumentChunk() {}

    public DocumentChunk(UUID documentId, int chunkIndex, String content,
                         Integer sourcePage, Integer tokenEstimate) {
        this.documentId     = documentId;
        this.chunkIndex     = chunkIndex;
        this.content        = content;
        this.sourcePage     = sourcePage;
        this.tokenEstimate  = tokenEstimate;
    }

    public UUID    getId()            { return id; }
    public UUID    getDocumentId()    { return documentId; }
    public int     getChunkIndex()    { return chunkIndex; }
    public String  getContent()       { return content; }
    public Integer getSourcePage()    { return sourcePage; }
    public Integer getTokenEstimate() { return tokenEstimate; }
    public Instant getCreatedAt()     { return createdAt; }
}
