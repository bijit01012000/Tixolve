package com.tixolve.chat.repository;

import com.tixolve.chat.entity.Message;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface MessageRepository extends JpaRepository<Message, UUID> {
    List<Message> findByConversationIdOrderByCreatedAtAsc(UUID conversationId);

    // Last N messages for conversation history in the prompt
    List<Message> findTop10ByConversationIdOrderByCreatedAtDesc(UUID conversationId);
}
