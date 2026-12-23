package com.tixolve.knowledge.service;

import com.tixolve.knowledge.dto.response.DocumentResponse;
import com.tixolve.knowledge.entity.Document;
import com.tixolve.knowledge.entity.IngestionJob;
import com.tixolve.knowledge.exception.DocumentNotFoundException;
import com.tixolve.knowledge.repository.DocumentChunkRepository;
import com.tixolve.knowledge.repository.DocumentRepository;
import com.tixolve.knowledge.repository.IngestionJobRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.*;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);

    private final DocumentRepository    documentRepository;
    private final IngestionJobRepository ingestionJobRepository;
    private final DocumentChunkRepository chunkRepository;
    private final S3StorageService      s3StorageService;
    private final IngestionService      ingestionService;

    @Value("${app.s3.bucket}")
    private String bucket;

    public DocumentService(DocumentRepository documentRepository,
                           IngestionJobRepository ingestionJobRepository,
                           DocumentChunkRepository chunkRepository,
                           S3StorageService s3StorageService,
                           IngestionService ingestionService) {
        this.documentRepository   = documentRepository;
        this.ingestionJobRepository = ingestionJobRepository;
        this.chunkRepository      = chunkRepository;
        this.s3StorageService     = s3StorageService;
        this.ingestionService     = ingestionService;
    }

    @Transactional
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN')")
    public DocumentResponse upload(MultipartFile file, String tenantId, String uploadedBy) {
        String originalName = file.getOriginalFilename() != null
            ? file.getOriginalFilename() : "document.pdf";
        requirePdf(file);
        String s3Key = "documents/" + tenantId + "/" + UUID.randomUUID() + "/" + originalName;

        s3StorageService.upload(s3Key, file);

        Document doc = new Document(
            tenantId, originalName, file.getContentType(), file.getSize(), s3Key, uploadedBy
        );
        documentRepository.save(doc);

        IngestionJob job = new IngestionJob(doc.getId());
        ingestionJobRepository.save(job);

        // Dispatch @Async only after the current transaction commits.
        // Without this, the async thread can start before the document row is
        // visible to other transactions — the classic async-before-commit race.
        UUID docId = doc.getId();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                ingestionService.ingest(docId);
            }
        });

        log.info("Document queued for ingestion: documentId={} tenantId={}", doc.getId(), tenantId);
        return DocumentResponse.from(doc);
    }

    /** Checks the file's own header: the name and content type come from the client. */
    private static void requirePdf(MultipartFile file) {
        try (var in = file.getInputStream()) {
            if (!new String(in.readNBytes(5), StandardCharsets.US_ASCII).equals("%PDF-")) {
                throw new IllegalArgumentException("Only PDF files are supported");
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Transactional(readOnly = true)
    public Page<DocumentResponse> list(String tenantId, int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100), Sort.by("createdAt").descending());
        return documentRepository.findByTenantId(tenantId, pageable).map(DocumentResponse::from);
    }

    @Transactional(readOnly = true)
    public DocumentResponse get(UUID id, String tenantId) {
        Document doc = documentRepository.findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new DocumentNotFoundException(id.toString()));
        return DocumentResponse.from(doc);
    }

    @Transactional
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN')")
    public void delete(UUID id, String tenantId) {
        Document doc = documentRepository.findByIdAndTenantId(id, tenantId)
            .orElseThrow(() -> new DocumentNotFoundException(id.toString()));

        chunkRepository.deleteByDocumentId(id);
        s3StorageService.delete(doc.getS3Key());
        documentRepository.delete(doc);

        log.info("Document deleted: documentId={} tenantId={}", id, tenantId);
    }
}
