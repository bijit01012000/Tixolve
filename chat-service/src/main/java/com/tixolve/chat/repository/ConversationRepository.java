package com.tixolve.chat.repository;

import com.tixolve.chat.entity.Conversation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface ConversationRepository extends JpaRepository<Conversation, UUID> {
    Page<Conversation> findByTenantIdAndUserIdOrderByUpdatedAtDesc(
        String tenantId, String userId, Pageable pageable);
    Optional<Conversation> findByIdAndTenantId(UUID id, String tenantId);
}
