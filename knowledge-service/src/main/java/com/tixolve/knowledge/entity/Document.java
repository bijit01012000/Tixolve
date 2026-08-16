package com.tixolve.knowledge.entity;

import com.tixolve.knowledge.entity.enums.DocumentStatus;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "documents")
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private String tenantId;

    @Column(nullable = false)
    private String filename;

    @Column(name = "content_type")
    private String contentType;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "s3_key", nullable = false, unique = true)
    private String s3Key;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DocumentStatus status = DocumentStatus.PENDING;

    @Column(name = "chunk_count")
    private int chunkCount = 0;

    @Column(name = "error_message")
    private String errorMessage;

    @Column(name = "uploaded_by", nullable = false)
    private String uploadedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Version
    private Long version;

    public Document() {}

    public Document(String tenantId, String filename, String contentType,
                    Long fileSize, String s3Key, String uploadedBy) {
        this.tenantId    = tenantId;
        this.filename    = filename;
        this.contentType = contentType;
        this.fileSize    = fileSize;
        this.s3Key       = s3Key;
        this.uploadedBy  = uploadedBy;
    }

    // Getters and setters
    public UUID           getId()           { return id; }
    public String         getTenantId()     { return tenantId; }
    public String         getFilename()     { return filename; }
    public String         getContentType()  { return contentType; }
    public Long           getFileSize()     { return fileSize; }
    public String         getS3Key()        { return s3Key; }
    public DocumentStatus getStatus()       { return status; }
    public int            getChunkCount()   { return chunkCount; }
    public String         getErrorMessage() { return errorMessage; }
    public String         getUploadedBy()   { return uploadedBy; }
    public Instant        getCreatedAt()    { return createdAt; }
    public Instant        getUpdatedAt()    { return updatedAt; }
    public Long           getVersion()      { return version; }

    public void setStatus(DocumentStatus status)         { this.status = status; }
    public void setChunkCount(int chunkCount)            { this.chunkCount = chunkCount; }
    public void setErrorMessage(String errorMessage)     { this.errorMessage = errorMessage; }
    public void setUpdatedAt(Instant updatedAt)          { this.updatedAt = updatedAt; }
}
