package com.tixolve.ticket.repository;

import com.tixolve.ticket.entity.OutboxEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {

    /** Returns all unpublished events in creation order for FIFO Kafka delivery */
    List<OutboxEvent> findByPublishedFalseOrderByCreatedAtAsc();
}
