package com.tixolve.ticket.repository;

import com.tixolve.ticket.entity.TicketEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TicketEventRepository extends JpaRepository<TicketEvent, UUID> {}
