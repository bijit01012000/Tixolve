package com.tixolve.knowledge.repository;

import com.tixolve.knowledge.entity.IngestionJob;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface IngestionJobRepository extends JpaRepository<IngestionJob, UUID> {
    Optional<IngestionJob> findTopByDocumentIdOrderByCreatedAtDesc(UUID documentId);
}
