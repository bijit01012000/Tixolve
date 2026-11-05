package com.tixolve.chat.controller;

import com.tixolve.chat.dto.request.SendMessageRequest;
import com.tixolve.chat.service.ChatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.UUID;

@RestController
@RequestMapping("/conversations")
@Tag(name = "Chat", description = "RAG-based AI chat with SSE streaming")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    // SSE endpoint — returns immediately with an open event stream.
    // The actual LLM call runs on chatExecutor (non-blocking).
    //
    // Client receives a stream of:
    //   data: <token>         (one per LLM output token)
    //   event: done\ndata: {messageId, citations, escalated, escalatedTicketId}
    //
    // INTERVIEW NOTE: SSE is one-directional (server → client) and works over
    // plain HTTP/1.1. Unlike WebSocket, it has automatic reconnect built into
    // the browser EventSource API. It's the right choice for token streaming
    // because it doesn't need bidirectional communication.
    @PostMapping(
        value  = "/{id}/messages",
        produces = MediaType.TEXT_EVENT_STREAM_VALUE
    )
    @Operation(summary = "Send a message and stream the AI response via SSE")
    public SseEmitter chat(
            @PathVariable UUID id,
            @RequestBody @Valid SendMessageRequest request,
            HttpServletRequest httpRequest) {
        String tenantId = httpRequest.getHeader("X-Tenant-Id");
        String userId   = httpRequest.getHeader("X-User-Id");

        // 5-minute timeout — must cover slow local LLMs (cold model load +
        // CPU-bound token generation). On timeout the async dispatch now
        // rebuilds the SecurityContext (see GatewayAuthenticationFilter), so
        // it surfaces as a clean connection close, not a 403.
        SseEmitter emitter = new SseEmitter(300_000L);
        chatService.streamChat(id, request.content(), tenantId, userId, emitter);
        return emitter;
    }
}
