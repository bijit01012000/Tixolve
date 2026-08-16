package com.tixolve.knowledge.entity;

import com.tixolve.knowledge.entity.enums.JobStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ingestion_jobs")
public class IngestionJob {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "document_id", nullable = false)
    private UUID documentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private JobStatus status = JobStatus.QUEUED;

    @Column(name = "chunks_total")
    private int chunksTotal = 0;

    @Column(name = "chunks_embedded")
    private int chunksEmbedded = 0;

    @Column(name = "error_message")
    private String errorMessage;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public IngestionJob() {}

    public IngestionJob(UUID documentId) {
        this.documentId = documentId;
    }

    public UUID      getId()             { return id; }
    public UUID      getDocumentId()     { return documentId; }
    public JobStatus getStatus()         { return status; }
    public int       getChunksTotal()    { return chunksTotal; }
    public int       getChunksEmbedded() { return chunksEmbedded; }
    public String    getErrorMessage()   { return errorMessage; }
    public Instant   getStartedAt()      { return startedAt; }
    public Instant   getCompletedAt()    { return completedAt; }
    public Instant   getCreatedAt()      { return createdAt; }

    public void setStatus(JobStatus status)           { this.status = status; }
    public void setChunksTotal(int chunksTotal)       { this.chunksTotal = chunksTotal; }
    public void setChunksEmbedded(int chunksEmbedded) { this.chunksEmbedded = chunksEmbedded; }
    public void setErrorMessage(String errorMessage)  { this.errorMessage = errorMessage; }
    public void setStartedAt(Instant startedAt)       { this.startedAt = startedAt; }
    public void setCompletedAt(Instant completedAt)   { this.completedAt = completedAt; }

    public void markStarted() {
        this.status    = JobStatus.EXTRACTING;
        this.startedAt = Instant.now();
    }

    public void markCompleted(int totalChunks) {
        this.status         = JobStatus.COMPLETED;
        this.chunksTotal    = totalChunks;
        this.chunksEmbedded = totalChunks;
        this.completedAt    = Instant.now();
    }

    public void markFailed(String errorMessage) {
        this.status       = JobStatus.FAILED;
        this.errorMessage = errorMessage;
        this.completedAt  = Instant.now();
    }
}
