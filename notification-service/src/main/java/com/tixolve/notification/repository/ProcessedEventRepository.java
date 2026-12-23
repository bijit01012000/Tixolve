package com.tixolve.notification.repository;

import com.tixolve.notification.entity.ProcessedEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface ProcessedEventRepository extends JpaRepository<ProcessedEvent, UUID> {

    /**
     * Claims an event: returns 1 the first time, 0 for a redelivery.
     *
     * save() cannot do this. The ID is assigned by us, so Spring Data calls
     * merge(), which finds the existing row and succeeds silently.
     */
    @Modifying
    @Query(value = "INSERT INTO processed_events (event_id, processed_at) VALUES (:eventId, now()) "
                 + "ON CONFLICT (event_id) DO NOTHING", nativeQuery = true)
    int claim(@Param("eventId") UUID eventId);
}
