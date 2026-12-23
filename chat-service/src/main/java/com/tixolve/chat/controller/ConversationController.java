package com.tixolve.chat.controller;

import com.tixolve.chat.dto.request.CreateConversationRequest;
import com.tixolve.chat.dto.response.ConversationResponse;
import com.tixolve.chat.service.ChatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/conversations")
@Tag(name = "Conversations", description = "Manage AI chat conversations")
public class ConversationController {

    private final ChatService chatService;

    public ConversationController(ChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Start a new conversation")
    public ConversationResponse create(@RequestBody @Valid CreateConversationRequest request,
                                        HttpServletRequest httpRequest) {
        return chatService.createConversation(
            httpRequest.getHeader("X-Tenant-Id"),
            httpRequest.getHeader("X-User-Id"),
            request.title()
        );
    }

    @GetMapping
    @Operation(summary = "List conversations for the current user")
    public Page<ConversationResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest httpRequest) {
        return chatService.listConversations(
            httpRequest.getHeader("X-Tenant-Id"),
            httpRequest.getHeader("X-User-Id"),
            page, size
        );
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a conversation with its full message history")
    public ConversationResponse get(@PathVariable UUID id, HttpServletRequest httpRequest) {
        boolean staff = httpRequest.isUserInRole("AGENT") || httpRequest.isUserInRole("ADMIN");
        return chatService.getConversation(
            id, httpRequest.getHeader("X-Tenant-Id"), httpRequest.getHeader("X-User-Id"), staff);
    }
}
