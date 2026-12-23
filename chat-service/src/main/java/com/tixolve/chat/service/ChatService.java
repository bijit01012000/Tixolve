package com.tixolve.chat.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tixolve.chat.dto.response.ConversationResponse;
import com.tixolve.chat.dto.response.MessageResponse;
import com.tixolve.chat.dto.response.StreamDoneEvent;
import com.tixolve.chat.entity.*;
import com.tixolve.chat.entity.enums.ConversationStatus;
import com.tixolve.chat.entity.enums.MessageRole;
import com.tixolve.chat.exception.ConversationNotFoundException;
import com.tixolve.chat.repository.*;
import com.tixolve.chat.service.KnowledgeServiceClient.ChunkResult;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.*;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ChatService {

    private static final Logger log = LoggerFactory.getLogger(ChatService.class);

    private static final String DEFAULT_TITLE     = "New conversation";
    private static final String ESCALATION_MARKER = "I don't have enough information";

    private final ConversationRepository conversationRepository;
    private final MessageRepository      messageRepository;
    private final OutboxEventRepository  outboxRepository;
    private final KnowledgeServiceClient knowledgeClient;
    private final ChatClient             chatClient;
    private final ObjectMapper           objectMapper;
    private final Counter                messagesTotal;
    private final Counter                messagesEscalated;
    private final TransactionTemplate    txTemplate;

    @Value("${app.chat.system-prompt}")           private String systemPrompt;
    @Value("${app.chat.max-history-messages:10}") private int    maxHistory;

    public ChatService(ConversationRepository conversationRepository,
                       MessageRepository messageRepository,
                       OutboxEventRepository outboxRepository,
                       KnowledgeServiceClient knowledgeClient,
                       ChatClient chatClient,
                       ObjectMapper objectMapper,
                       MeterRegistry meterRegistry,
                       TransactionTemplate txTemplate) {
        this.conversationRepository = conversationRepository;
        this.messageRepository      = messageRepository;
        this.outboxRepository       = outboxRepository;
        this.knowledgeClient        = knowledgeClient;
        this.chatClient             = chatClient;
        this.objectMapper           = objectMapper;
        this.txTemplate             = txTemplate;
        this.messagesTotal          = Counter.builder("chat.messages")
            .description("Assistant responses completed")
            .register(meterRegistry);
        this.messagesEscalated      = Counter.builder("chat.messages.escalated")
            .description("Assistant responses that triggered escalation — divide by chat_messages_total for escalation rate")
            .register(meterRegistry);
    }

    // ── Create / list / get ───────────────────────────────────────────────────

    @Transactional
    public ConversationResponse createConversation(String tenantId, String userId, String title) {
        Conversation conversation = new Conversation(tenantId, userId, title);
        return ConversationResponse.from(conversationRepository.save(conversation));
    }

    @Transactional(readOnly = true)
    public Page<ConversationResponse> listConversations(String tenantId, String userId,
                                                         int page, int size) {
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.clamp(size, 1, 100));
        return conversationRepository
            .findByTenantIdAndUserIdOrderByUpdatedAtDesc(tenantId, userId, pageable)
            .map(ConversationResponse::from);
    }

    @Transactional(readOnly = true)
    public ConversationResponse getConversation(UUID id, String tenantId, String userId, boolean staff) {
        // Staff can read any conversation in the tenant: escalated tickets link to them.
        Conversation conv = load(id, tenantId, userId, staff);
        List<MessageResponse> messages = messageRepository
            .findByConversationIdOrderByCreatedAtAsc(id)
            .stream().map(MessageResponse::from).toList();
        return ConversationResponse.from(conv, messages);
    }

    // ── Streaming chat ────────────────────────────────────────────────────────
    // Returns SseEmitter immediately. The actual LLM call runs on chatExecutor
    // so the servlet thread is released. Tokens stream back as SSE data events;
    // a final "done" event carries the message ID, citations, and escalation flag.

    @Async("chatExecutor")
    public void streamChat(UUID conversationId, String userContent,
                            String tenantId, String userId, SseEmitter emitter) {
        try {
            doStreamChat(conversationId, userContent, tenantId, userId, emitter);
        } catch (Exception e) {
            log.error("Chat streaming failed for conversation {}: {}", conversationId, e.getMessage(), e);
            try { emitter.completeWithError(e); } catch (Exception ignored) {}
        }
    }

    private void doStreamChat(UUID conversationId, String userContent,
                               String tenantId, String userId, SseEmitter emitter) throws Exception {
        Conversation conv = load(conversationId, tenantId, userId, false); // only the owner may write
        if (conv.getStatus() == ConversationStatus.ESCALATED ||
            conv.getStatus() == ConversationStatus.CLOSED) {
            sendError(emitter, "Conversation is " + conv.getStatus().name().toLowerCase());
            return;
        }

        // ── Step 1: Persist user message ──────────────────────────────────────
        Message userMsg = saveMessage(conversationId, MessageRole.USER, userContent, null);

        // ── Step 2: Retrieve context from knowledge-service (hybrid search) ───
        List<ChunkResult> chunks = knowledgeClient.search(userContent, tenantId);
        log.debug("Retrieved {} chunks for conversation {}", chunks.size(), conversationId);

        // ── Step 3: Build RAG prompt ──────────────────────────────────────────
        List<Message> history = messageRepository
            .findTop10ByConversationIdOrderByCreatedAtDesc(conversationId);
        Collections.reverse(history); // oldest-first for prompt order
        // Exclude the user message we just saved (it's the current turn)
        history = history.stream()
            .filter(m -> !m.getId().equals(userMsg.getId()))
            .collect(Collectors.toList());

        String prompt = buildPrompt(userContent, chunks, history);

        // ── Step 4: Stream LLM response ───────────────────────────────────────
        StringBuilder fullResponse = new StringBuilder();

        chatClient.prompt()
            .system(systemPrompt)
            .user(prompt)
            .stream()
            .content()
            .doOnNext(token -> fullResponse.append(token))
            .doOnError(err -> {
                log.error("LLM stream error: {}", err.getMessage());
                try { emitter.completeWithError(err); } catch (Exception ignored) {}
            })
            .doOnComplete(() -> {
                try {
                    String response = fullResponse.toString();
                    boolean escalate = shouldEscalate(response);
                    messagesTotal.increment();
                    if (escalate) messagesEscalated.increment();

                    // ── Step 5: Persist assistant message + outbox (if escalating) ──
                    // One transaction: the answer, the conversation status and the
                    // outbox event commit together or not at all. TransactionTemplate,
                    // not @Transactional: this is a call within the same class, which
                    // bypasses the Spring proxy, so the annotation would do nothing.
                    // An "I don't know" answer is not grounded in any source.
                    List<Message.CitationRef> citationRefs = escalate ? List.of() : toCitationRefs(chunks, userContent);
                    Message assistantMsg = txTemplate.execute(status -> {
                        Message saved = messageRepository.save(new Message(
                            conversationId, MessageRole.ASSISTANT, response, citationRefs));
                        updateConversation(conversationId, userContent, escalate);
                        if (escalate) {
                            outboxRepository.save(new OutboxEvent(
                                conversationId.toString(), "Conversation", "chat.escalated",
                                buildEscalationPayload(conversationId, tenantId, userId, userContent)));
                            log.info("Conversation escalated: conversationId={} tenantId={}", conversationId, tenantId);
                        }
                        return saved;
                    });

                    // ── Step 6: Send done event with metadata ─────────────────────
                    List<MessageResponse.CitationRef> responseCitations =
                        citationRefs.stream()
                            .map(c -> new MessageResponse.CitationRef(
                                c.chunkId(), c.documentId(), c.filename(), c.chunkIndex(), c.snippet()))
                            .toList();

                    // The ticket ID is not known yet: ticket-service creates the ticket from
                    // the Kafka event, then TicketCreatedConsumer links it to the conversation.
                    StreamDoneEvent done = new StreamDoneEvent(
                        assistantMsg.getId(), responseCitations, escalate, null);
                    emitter.send(SseEmitter.event()
                        .name("done")
                        .data(objectMapper.writeValueAsString(done)));
                    emitter.complete();

                } catch (Exception e) {
                    log.error("Post-stream processing failed: {}", e.getMessage(), e);
                    try { emitter.completeWithError(e); } catch (Exception ignored) {}
                }
            })
            .subscribe(token -> {
                try {
                    emitter.send(SseEmitter.event().data(token));
                } catch (IOException e) {
                    log.warn("SSE send failed (client disconnected): {}", e.getMessage());
                }
            });
    }

    // ── Prompt construction ───────────────────────────────────────────────────
    // INTERVIEW NOTE: The prompt has three layers:
    //  1. System instruction (persona + grounding rule)
    //  2. Retrieved context with numbered source labels
    //  3. Conversation history (last N turns) + current user message
    // Numbered labels ([Source 1], [Source 2]) map to citation chips in the UI.

    private String buildPrompt(String userQuestion, List<ChunkResult> chunks,
                                List<Message> history) {
        StringBuilder sb = new StringBuilder();

        if (!chunks.isEmpty()) {
            sb.append("CONTEXT (answer only from these sources):\n\n");
            for (int i = 0; i < chunks.size(); i++) {
                ChunkResult c = chunks.get(i);
                sb.append("[Source ").append(i + 1).append("] ")
                  .append("(").append(c.filename()).append(")\n")
                  .append(c.content()).append("\n\n");
            }
        } else {
            sb.append("CONTEXT: No relevant documents found in the knowledge base.\n\n");
        }

        if (!history.isEmpty()) {
            sb.append("CONVERSATION HISTORY:\n");
            for (Message m : history) {
                sb.append(m.getRole().name()).append(": ").append(m.getContent()).append("\n");
            }
            sb.append("\n");
        }

        sb.append("USER: ").append(userQuestion);
        return sb.toString();
    }

    // ── Escalation ────────────────────────────────────────────────────────────
    // Heuristic: if the model signals it can't answer from context, escalate.
    // Phase 6 will add ticket-service integration via the chat.escalated Kafka event.

    private boolean shouldEscalate(String response) {
        return response.replace('\u2019', '\'').contains(ESCALATION_MARKER); // models may emit a curly apostrophe
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private Message saveMessage(UUID conversationId, MessageRole role, String content,
                                   List<Message.CitationRef> citations) {
        return messageRepository.save(new Message(conversationId, role, content, citations));
    }

    /** Runs inside the completion transaction. Re-reads the row so no stale copy is written back. */
    private void updateConversation(UUID id, String userContent, boolean escalate) {
        conversationRepository.findById(id).ifPresent(c -> {
            // Name the conversation after its first question; the UI creates it as "New conversation".
            if (DEFAULT_TITLE.equals(c.getTitle())) c.setTitle(excerpt(userContent, 60));
            if (escalate) c.setStatus(ConversationStatus.ESCALATED);
            c.setUpdatedAt(Instant.now());
            conversationRepository.save(c);
        });
    }

    /** 404 for someone else's conversation, so its existence is not revealed. */
    private Conversation load(UUID id, String tenantId, String userId, boolean staff) {
        return conversationRepository.findByIdAndTenantId(id, tenantId)
            .filter(c -> staff || c.getUserId().equals(userId))
            .orElseThrow(() -> new ConversationNotFoundException(id.toString()));
    }

    /** The part of a passage that shares the most words with the question. */
    static String relevantExcerpt(String text, String question, int max) {
        String flat = text.strip().replaceAll("\\s+", " ");
        if (flat.length() <= max) return flat;

        String lower = flat.toLowerCase();
        Set<String> words = Arrays.stream(question.toLowerCase().split("\\W+"))
            .filter(w -> w.length() > 3)
            .collect(Collectors.toSet());

        int best = 0;
        long bestScore = -1;
        for (int start = 0; start >= 0 && start < flat.length(); start = nextWord(flat, start)) {
            String window = lower.substring(start, Math.min(start + max, lower.length()));
            long score = words.stream().filter(window::contains).count();
            if (score > bestScore) { bestScore = score; best = start; }
            if (start + max >= flat.length()) break;
        }
        if (bestScore == 0) return excerpt(flat, max); // nothing in common: show the beginning

        // Matches sit at the end of the first window that contains them all, so
        // move forward until dropping another word would lose a match.
        for (int next = nextWord(flat, best); next > 0 && next + max / 2 < flat.length(); next = nextWord(flat, next)) {
            String window = lower.substring(next, Math.min(next + max, lower.length()));
            if (words.stream().filter(window::contains).count() < bestScore) break;
            best = next;
        }
        return (best > 0 ? "…" : "") + excerpt(flat.substring(best), max);
    }

    private static int nextWord(String text, int from) {
        int space = text.indexOf(' ', from);
        return space < 0 ? -1 : space + 1;
    }

    private static String excerpt(String text, int max) {
        String flat = text.strip().replaceAll("\\s+", " ");
        return flat.length() <= max ? flat : flat.substring(0, max - 1).stripTrailing() + "…";
    }

    private List<Message.CitationRef> toCitationRefs(List<ChunkResult> chunks, String question) {
        return chunks.stream()
            .map(c -> new Message.CitationRef(
                c.chunkId(), c.documentId(), c.filename(), c.chunkIndex(), relevantExcerpt(c.content(), question, 280)))
            .toList();
    }

    private void sendError(SseEmitter emitter, String message) throws IOException {
        emitter.send(SseEmitter.event().name("error").data(message));
        emitter.complete();
    }

    private String buildEscalationPayload(UUID conversationId, String tenantId,
                                           String userId, String summary) {
        try {
            return objectMapper.writeValueAsString(Map.of(
                "conversationId",   conversationId.toString(),
                "tenantId",         tenantId,
                "userId",           userId,
                "summary",          summary.length() > 200 ? summary.substring(0, 200) : summary,
                "suggestedPriority", "MEDIUM"
            ));
        } catch (Exception e) {
            return "{}";
        }
    }
}
