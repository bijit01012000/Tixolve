package com.tixolve.knowledge.repository;

import com.tixolve.knowledge.entity.Document;
import com.tixolve.knowledge.entity.enums.DocumentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface DocumentRepository extends JpaRepository<Document, UUID> {
    Page<Document> findByTenantId(String tenantId, Pageable pageable);
    Page<Document> findByTenantIdAndStatus(String tenantId, DocumentStatus status, Pageable pageable);
    Optional<Document> findByIdAndTenantId(UUID id, String tenantId);
    long countByTenantIdAndStatus(String tenantId, DocumentStatus status);
}
