# Tixolve — Complete Interview Q&A

> A master list of questions an interviewer can realistically ask about this project, grounded in the actual code.
> Organized by topic, easy → hard within each section. Answers are written to be spoken out loud.
> Companion to `INTERVIEW_QA.md` (this file is broader and includes gaps/behavioral/rapid-fire).
>
> **The system in one line:** RAG-based AI knowledge assistant + support ticketing, built as 6 Spring Boot (Java 21) microservices behind a Spring Cloud Gateway, REST for sync calls, Kafka (outbox pattern) for events, React + TypeScript frontend.

---

## Table of Contents

1. [Project & Elevator Pitch](#1-project--elevator-pitch)
2. [Architecture & Microservices](#2-architecture--microservices)
3. [API Gateway](#3-api-gateway)
4. [Auth & Security](#4-auth--security)
5. [Data & Persistence](#5-data--persistence)
6. [Outbox Pattern & Dual-Write](#6-outbox-pattern--dual-write)
7. [Kafka & Event-Driven](#7-kafka--event-driven)
8. [AI / RAG — Ingestion](#8-ai--rag--ingestion)
9. [AI / RAG — Retrieval & Hybrid Search](#9-ai--rag--retrieval--hybrid-search)
10. [AI / RAG — Generation, Prompting & Escalation](#10-ai--rag--generation-prompting--escalation)
11. [Chat Service & SSE Streaming](#11-chat-service--sse-streaming)
12. [Ticket Service & State Machine](#12-ticket-service--state-machine)
13. [Notification Service & WebSocket](#13-notification-service--websocket)
14. [Frontend](#14-frontend)
15. [Observability](#15-observability)
16. [Docker, Infra & Deployment](#16-docker-infra--deployment)
17. [Testing & Quality (Honest Gaps)](#17-testing--quality-honest-gaps)
18. [Scaling & Production-Readiness](#18-scaling--production-readiness)
19. [Trade-offs & "What Would You Do Differently"](#19-trade-offs--what-would-you-do-differently)
20. [Behavioral / Project-Level](#20-behavioral--project-level)
21. [Rapid-Fire Concept Check](#21-rapid-fire-concept-check)

---

## 1. Project & Elevator Pitch

**Q: Give me the 30-second overview.**
An internal enterprise platform that combines two things: an AI knowledge assistant that answers questions from your company's uploaded documents with cited sources (RAG), and a support ticketing system. When the AI can't answer confidently, it auto-escalates to a human support ticket. Backend is six Spring Boot microservices on Java 21 — REST for synchronous calls, Kafka for event-driven side effects. AI runs through Spring AI so I can swap Claude (demo) for Ollama (local dev). Frontend is React + TypeScript with TanStack Query.

**Q: Is this production software?**
No — it's a portfolio/interview project. The explicit goal is "architecture I can defend in an interview" over feature count. So I deliberately chose textbook-correct patterns (outbox, database-per-service, gateway trust boundary) even when a shortcut would have shipped faster, because the point is to demonstrate distributed-systems reasoning.

**Q: What are the six services?**
`api-gateway` (routing, JWT validation, rate limiting), `auth-service` (app-specific user/role metadata on top of Keycloak), `knowledge-service` (document ingestion + vector search), `chat-service` (RAG orchestration + SSE streaming), `ticket-service` (ticket CRUD + workflow), and `notification-service` (Kafka consumer → WebSocket push, no inbound REST).

**Q: What did you actually build vs. plan?**
All six services are scaffolded and functional; ingestion, hybrid search, RAG chat with SSE streaming, ticket workflow, Kafka wiring with the outbox pattern, and WebSocket notifications are implemented. The honest gaps: no automated tests yet, and AWS deployment is on-demand only (not continuously deployed) for cost reasons.

---

## 2. Architecture & Microservices

**Q: Why microservices for a solo portfolio project? Isn't that over-engineering?**
Two honest reasons. First, genuinely different scaling profiles: knowledge ingestion is async, CPU-heavy batch work; chat is synchronous and latency-sensitive with long-lived SSE connections. You can't scale those independently in a monolith. Second, the project's purpose is to demonstrate distributed-systems patterns — outbox, Kafka, database-per-service, gateway trust boundary. I'll openly say a modular monolith would ship the MVP faster for one developer; I chose micro deliberately for demonstration, not because it's objectively "better" here.

**Q: How do you avoid this becoming a distributed monolith?**
Three hard rules I enforce in code review: (1) no service reads another service's tables — cross-service reads go through REST; (2) cross-service side effects go through Kafka, so producers don't know consumers exist; (3) services are split by domain (chat / tickets / knowledge), not by technical layer. If I'd split by layer or shared a DB, I'd get all the operational cost of micro with none of the isolation benefit.

**Q: Why are `chat-service` and `knowledge-service` separate — they're both "AI"?**
Different scaling and latency profiles, which is the whole point of a service boundary. Ingestion (knowledge-service) is bursty, async, and CPU-bound on embedding. Chat is synchronous, latency-sensitive, holds open SSE connections. Merging them would couple two things that need to scale on completely different axes. It's a deliberate, defensible boundary — not accidental complexity.

**Q: How do services communicate, and when do you pick which?**
The rule: **if you need the response to proceed, use REST; if you're firing a side effect, use Kafka.** chat-service calls knowledge-service's `/search` synchronously over REST because it needs the chunks to build the prompt. ticket-service publishes `ticket.created` over Kafka and doesn't wait — notification-service and chat-service react whenever they want.

**Q: How do you handle a downstream service being down?**
For Kafka: the outbox pattern means events survive broker downtime — they sit in the DB and publish when Kafka recovers. For REST: the production answer is Resilience4j circuit breakers so chat-service fails fast instead of piling up threads when knowledge-service degrades, with a graceful "knowledge base temporarily unavailable" fallback. I'll be honest that the circuit breaker is a documented next step, not yet wired.

**Q: What are the boundaries of each service's data ownership?**
Database-per-service. `auth_db`, `knowledge_db`, `chat_db`, `ticket_db`, `notification_db`. In dev they share one Postgres instance to save cost, but with separate schemas and zero cross-schema joins — in real prod they'd be separate instances. The gateway owns no data (stateless).

---

## 3. API Gateway

**Q: What does the gateway actually do?**
Single entry point. It validates the JWT signature against Keycloak's JWKS, extracts business claims, strips path prefixes, routes to the right service, rate-limits, and handles CORS. It's the sole trust boundary — everything behind it trusts its headers.

**Q: Walk me through the most important filter.**
`JwtClaimsExtractionFilter`. After Spring Security validates the JWT earlier in the reactive filter chain, this filter pulls `sub` (user ID), the custom `tenant_id` claim, and the highest-privilege role from `realm_access.roles`, and injects them as trusted internal headers: `X-User-Id`, `X-Tenant-Id`, `X-User-Role`. Downstream services read those headers instead of re-parsing the JWT.

**Q: If services trust `X-User-Id`, can't a client just forge that header?**
No — and this is the key security contract. Those headers are only trustworthy because the gateway is the _sole_ ingress and it overwrites any incoming `X-User-Id` with the value from the validated JWT. If a client sent a forged header directly, the gateway replaces it. In real prod you'd also lock this down at the network layer (services not publicly reachable, mTLS between gateway and services) so nobody can bypass the gateway.

**Q: Why is that filter ordered `LOWEST_PRECEDENCE - 100`?**
It has to run _after_ Spring Security populates the reactive SecurityContext (so the JWT is already validated and available) but _before_ the routing/StripPrefix filters forward the request. Ordering is load-bearing here — get it wrong and you either read an empty security context or inject headers after the request already left.

**Q: How does rate limiting work and why Redis?**
Spring Cloud Gateway's `RequestRateLimiter` with a token-bucket algorithm (replenishRate + burstCapacity), keyed per authenticated user (JWT subject), falling back to client IP for anonymous routes. It's backed by Redis because the gateway runs as multiple stateless instances — an in-memory counter would let a user hit 10× the limit by spreading requests across 10 instances. Redis gives one shared atomic counter, and Spring's Lua script makes the check-and-decrement atomic so there's no race.

**Q: Why is the gateway reactive (WebFlux) while the services are servlet-based (MVC)?**
The gateway is I/O-bound proxying — mostly waiting on network — which is exactly WebFlux's sweet spot: a few event-loop threads handle thousands of concurrent connections. The business services do blocking DB/JPA work where the servlet model with a thread pool is simpler to reason about and debug. Right tool per workload.

---

## 4. Auth & Security

**Q: Explain the auth flow end to end.**
Frontend does Keycloak Authorization Code + PKCE login. Keycloak returns an auth code; the frontend exchanges it (with the PKCE `code_verifier`) for tokens. The access token (short-lived JWT) lives in JavaScript memory; the refresh token lives in an httpOnly cookie. Every API call sends the access token as a Bearer header. The gateway validates the signature against Keycloak's cached JWKS, extracts `userId`/`tenantId`/role, and forwards trusted headers. Downstream services do no JWT validation — they trust the gateway.

**Q: What's PKCE and why do SPAs need it?**
PKCE stops authorization-code interception. The frontend generates a random `code_verifier`, hashes it into a `code_challenge`, sends the challenge on the auth request, then must present the original verifier when exchanging the code. An attacker who steals the code (logs, redirect, shared device) can't exchange it without the verifier. SPAs need it because they can't keep a `client_secret` — it'd be visible in the JS bundle.

**Q: Why keep the access token in memory, not localStorage?**
localStorage is readable by any script on the page — one XSS from a compromised dependency exfiltrates the token. In-memory means it lives in a closure that injected scripts can't reach. The cost is the token vanishes on refresh, which I handle with silent refresh via the httpOnly refresh cookie.

**Q: Where does role-based authorization actually happen?**
At each service with `@PreAuthorize` against `ROLE_USER`, `ROLE_AGENT`, `ROLE_ADMIN`. The gateway forwards the role in `X-User-Role`; each service reconstructs an `Authentication` from the gateway headers (via a `GatewayAuthenticationFilter`) so method-level security works. So authentication is centralized at the gateway; authorization is enforced per-service where the business rules live.

**Q: Why both Keycloak AND an auth-service? Isn't that redundant?**
Keycloak owns identity — credentials, tokens, the OIDC protocol. auth-service owns _application_ concerns Keycloak shouldn't: app-specific user metadata, tenant mapping, and role-to-app-permission mapping. You don't put "which tickets can this user's team see" in your identity provider. Clean separation: Keycloak = who you are, auth-service = what you are in _this_ app.

**Q: How is multi-tenancy enforced?**
Every row carries a `tenant_id`, and every query filters on it — e.g. `findByIdAndTenantId(...)` in ticket-service, and the search SQL has `WHERE d.tenant_id = ?`. The tenant comes from the validated JWT claim via the gateway header, never from a client-supplied parameter, so a user can't request another tenant's data by changing an ID. The design supports tenant switching; the v1 UI doesn't expose a switcher.

**Q: What's the trust boundary and its risk?**
The gateway is the single trust boundary. The risk is that if a service is reachable _without_ going through the gateway, the header-trust model breaks — anyone could forge `X-User-Id`. The mitigation in real prod is network isolation (private subnets/security groups so services only accept traffic from the gateway) plus mTLS. I call this out as the assumption the whole model rests on.

---

## 5. Data & Persistence

**Q: Explain database-per-service and its benefit.**
Each service owns its schema; no cross-service joins. That gives schema autonomy — ticket-service can add a column or change a type without coordinating with anyone. In a shared DB, every migration is a cross-team negotiation and one service's bad query can lock another's tables. It also prevents the "lazy join" that silently couples services and makes them impossible to split later.

**Q: How do you manage schema migrations?**
Flyway, versioned SQL per service (`V1__…`, `V2__…`). Each service migrates its own DB on startup. This keeps schema changes in version control, ordered, and repeatable — and reinforces database-per-service because each service's migrations only touch its own tables.

**Q: I see a `V3__add_optimistic_lock_version.sql`. Explain optimistic locking here.**
JPA `@Version`. Each update reads the current version, and the UPDATE includes `WHERE version = ?`; if someone else updated the row in between, zero rows match and Hibernate throws `OptimisticLockException`. I use it in the ingestion pipeline (document status transitions) and auth. It's "optimistic" because it assumes conflicts are rare and only pays the cost on actual collision — no row locks held during the long-running work. Pessimistic locking would hold a DB lock across the whole ingestion, which is exactly what I want to avoid.

**Q: Why VARCHAR + CHECK constraint for status/priority instead of a native Postgres enum?**
`ALTER TYPE ... ADD VALUE` can't run inside a transaction and historically needs an exclusive lock — so adding a new ticket status becomes a downtime migration. With VARCHAR + CHECK, adding a status is a transactional `DROP/ADD CONSTRAINT` that runs online. Slightly weaker DB-level typing, but Hibernate's `@Enumerated(STRING)` + bean validation enforce valid values before anything reaches the DB.

**Q: Why store embeddings in a separate `chunk_embeddings` table?**
Three reasons: (1) different access pattern — embeddings are only touched via the `<=>` vector operator, never `SELECT *`, so separating them avoids dragging 768 floats into every chunk read; (2) re-embedding isolation — switching embedding models (768→1536 dims) only rewrites `chunk_embeddings`, leaving source text untouched; (3) future multi-model support — one chunk could hold multiple embedding rows for A/B testing retrieval.

**Q: Why raw JDBC for embeddings instead of JPA?**
Hibernate can't map `float[]` to pgvector's `vector(768)` type. So chunks go through JPA but embeddings use `JdbcTemplate` with an explicit `?::vector` cast. I use `saveAndFlush` on the chunk first so the INSERT fires before the embedding insert, because `chunk_embeddings` has an FK on `chunk_id`.

---

## 6. Outbox Pattern & Dual-Write

**Q: What's the dual-write problem?**
When one operation must write to two systems — the DB and Kafka — they're independent I/O calls, so any failure between them causes divergence. DB commits but Kafka is down → the event is lost forever and downstream never finds out. Or Kafka publishes but the DB rolls back → you announced a change that doesn't exist. There's no way to make two separate systems atomic with a plain try/catch.

**Q: How does the outbox pattern fix it?**
Write the business entity _and_ an `outbox_events` row in the **same DB transaction**. Both commit or both roll back — you can never have a committed business change without its pending event. A separate scheduled poller reads unpublished rows, sends them to Kafka, and marks them published. The Kafka publish becomes a _consequence_ of a committed row, not a competing write.

**Q: Show me where this happens in code.**
In `TicketService.createTicket` — inside one `@Transactional` method I `ticketRepository.save(ticket)` and `outboxEventRepository.save(new OutboxEvent(...))`. Same for status changes, chat escalation (`ChatService.handleEscalation`), and `IngestionService.completeIngestion` (document status → COMPLETED + `document.ingested` outbox row, atomically).

**Q: What does the poller guarantee — exactly-once?**
At-least-once. `OutboxEventPoller` runs on a schedule, reads unpublished rows, publishes, marks published. If it crashes after publishing but before marking published, it republishes on restart — a duplicate. So the delivery guarantee is at-least-once, and consumers must be idempotent to get effectively-once.

**Q: Why two separate tables — `outbox_events` and `ticket_events`?**
Different purposes, retention, and query patterns. `outbox_events` is a delivery mechanism — write once, mark published, lifecycle ends at Kafka. `ticket_events` is an audit trail — read by agents, shown in ticket history, kept indefinitely. Merging them would put a meaningless `published` column on your audit log and make your outbox queries scan audit-only rows.

**Q: How does the poller behave once you actually wire Kafka?**
Early phases the poller just logged the event and marked it published — proving the transaction semantics without a broker. Wiring Kafka replaced the log line with `kafkaTemplate.send(eventType, aggregateId, payload)`. Everything else — scheduling, the unpublished query, mark-published, at-least-once retry — stayed identical. That's the payoff of building the outbox structure first: Kafka is a config swap, not a rewrite.

---

## 7. Kafka & Event-Driven

**Q: What are your topics, producers, and consumers?**

- `ticket.created` — produced by ticket-service; consumed by notification-service and chat-service.
- `ticket.status-changed` — ticket-service → notification-service.
- `document.ingested` — knowledge-service → chat-service.
- `chat.escalated` — chat-service → ticket-service (creates the human ticket).
  One consumer group per consuming service.

**Q: How do you handle duplicate messages?**
Idempotent consumers. Kafka is at-least-once, so I dedupe. Two approaches in the codebase: notification-service keeps a `processed_events` table keyed by `eventId` — check before processing, record after, in the same transaction as the effect. ticket-service's escalation handler uses a _business_ idempotency key instead: it short-circuits if a ticket already exists for that `conversationId`, because "one ticket per conversation" is the natural invariant. Both give effectively-once.

**Q: Business idempotency key vs. a generic dedup table — why choose one?**
A generic `processed_events` table is universal but adds a row and a lookup per event. When there's a natural unique invariant — one ticket per conversation — using it as the idempotency key is cleaner and self-documenting: the dedup is enforced by domain meaning, not bookkeeping. I use the generic table where no such invariant exists (notifications).

**Q: How is ordering handled?**
I key events by aggregate ID (e.g. ticketId/conversationId), so all events for one aggregate land on the same partition and are consumed in order. Cross-aggregate ordering isn't guaranteed, which is fine — there's no business rule that requires ticket A's events to be ordered relative to ticket B's.

**Q: What about poison messages / a message that always fails?**
Right now a failing consumer logs and moves on (the `@KafkaListener` catches and logs). The production answer is a dead-letter topic with a retry/backoff policy (Spring Kafka's `DefaultErrorHandler` + `DeadLetterPublishingRecoverer`) so a poison message doesn't block the partition. I'll flag that as a documented next step rather than claiming it's done.

**Q: Why does notification-service expose no inbound REST?**
To enforce the event-driven boundary. If it had REST endpoints, services would call it directly and couple to it. With Kafka as the only input, producers don't know it exists — adding a notification trigger means adding a consumer, not discovering and calling an endpoint. It also keeps the service single-purpose: consume events, push notifications.

**Q: Exactly-once — could you get it?**
True exactly-once needs Kafka transactions (transactional producer + `read_process_write` with consumer offsets committed in the same transaction). I deliberately chose at-least-once + idempotent consumers because it's simpler, more robust to consumer restarts, and the standard industry pattern. Exactly-once is the noted upgrade path.

---

## 8. AI / RAG — Ingestion

**Q: What is RAG and why not fine-tuning?**
Retrieval-Augmented Generation retrieves relevant passages at query time and injects them into the prompt, so the model answers from _those_, not training weights. Fine-tuning bakes knowledge into weights: expensive to redo when docs change, still hallucinates, and you can't audit which source produced an answer. RAG updates instantly on re-index, is auditable via citations, and reduces hallucination because the prompt says "answer only from context."

**Q: Walk me through the ingestion pipeline.**
Async on a dedicated `ingestionExecutor` pool. (1) Upload PDF → S3 (MinIO locally); return 201 with PENDING immediately. (2) Apache Tika `AutoDetectParser` streams the file and extracts plain text. (3) Fixed-size chunking ~2000 chars (~500 tokens) with 200-char overlap, trying to break on a sentence boundary in the back half of the window. (4) Each chunk → Spring AI `EmbeddingModel` (Ollama `nomic-embed-text`, 768 dims) → written to pgvector via `JdbcTemplate` with `?::vector`. (5) In one final `@Transactional` `completeIngestion`: status → COMPLETED, chunk count recorded, `document.ingested` written to the outbox.

**Q: Why is embedding done _outside_ the transaction, per chunk?**
Each embed call hits Ollama and can be slow. If I held a DB transaction open across that inference, I'd pin a connection for seconds per chunk and exhaust the pool under load. So I embed outside any transaction, then write the chunk + embedding in a _short_ per-chunk transaction. The trade-off: those per-chunk writes aren't one atomic unit, but that's fine — if the job dies partway, the document stays non-COMPLETED and no `document.ingested` event fires, so nothing downstream sees a half-ingested doc.

**Q: So how is `document.ingested` still safe if chunks are written non-atomically?**
Because the event is only written in the final `completeIngestion` transaction alongside the status flip to COMPLETED. Either the document is COMPLETED _and_ the event is in the outbox, or neither. The earlier per-chunk writes are durable work but don't gate the event. It's the outbox pattern giving me a clean atomic "done" boundary.

**Q: What's the async-before-commit race, and did you hit it?**
If you call an `@Async` method from inside a `@Transactional` method, the async thread can start before the outer transaction commits — it opens a new connection, tries to load the row you "just saved," and gets not-found because the row isn't visible yet. The fix is to dispatch the async work only _after commit_, via a `TransactionSynchronizationManager` afterCommit hook. It's nasty because it passes every unit test (tests rarely run realistic async threading) and only surfaces under real concurrency.

**Q: Why fixed-size chunking? Isn't semantic chunking better?**
Semantic/recursive chunking gives better retrieval quality but adds complexity. Fixed-size with overlap is defensible for an MVP, and hybrid search + RRF compensates for some boundary-split damage. I sentence-align the cut when I can. Semantic chunking is an explicit "with more time" item.

**Q: What does the overlap buy you?**
Continuity across boundaries. If an answer straddles a chunk cut, the 200-char overlap means the surrounding sentence appears in both neighbors, so retrieval still surfaces a chunk containing the full context instead of a sentence sliced in half.

---

## 9. AI / RAG — Retrieval & Hybrid Search

**Q: How does hybrid search work?**
Two parallel queries. **Vector**: embed the query with the _same_ model used at ingestion, then `ORDER BY embedding <=> ?::vector` — pgvector's cosine-distance operator (lower = closer), returning top-20. **Keyword**: Postgres full-text with `to_tsvector`/`plainto_tsquery` and `ts_rank`, top-20. Then I merge the two ranked lists with Reciprocal Rank Fusion and return top-K (default 5).

**Q: Why hybrid instead of pure vector?**
Pure vector nails semantic paraphrase but misses exact literals — product names, ticket IDs, version numbers, error codes — because those aren't semantically "close" to anything. Pure keyword nails literals but misses paraphrase. Hybrid gets both, which is why production RAG systems use it.

**Q: Explain RRF and why not just add the raw scores?**
Reciprocal Rank Fusion: `score(chunk) = Σ 1/(rank + k)` across both lists, `k=60` (Cormack et al. 2009). You can't add raw scores because cosine similarity and `ts_rank` are on totally different, non-comparable scales — you'd need normalization, which is fragile. Ranks _are_ comparable. RRF rewards chunks that appear high in _either_ list and especially in _both_, and `k=60` dampens the dominance of a single #1 hit so one list can't monopolize the result.

**Q: What does the `<=>` operator do and why is it fast?**
It's pgvector's cosine-distance operator. The HNSW index on `chunk_embeddings` turns the nearest-neighbor search from O(n) linear scan into roughly O(log n) approximate search. HNSW is a navigable small-world graph — you hop through the graph toward the query vector instead of comparing against every row.

**Q: Why pgvector instead of Pinecone/Qdrant?**
At this scale — thousands of chunks, not millions — pgvector is plenty and it's one less piece of infrastructure. Chunk metadata already lives in Postgres, so co-locating vectors means no cross-DB lookup in the RRF merge. The honest trade-off: at tens of millions of vectors, a purpose-built vector DB has better-tuned ANN indexes and query performance. I'd migrate when scale justifies the operational cost, not before.

**Q: Where do you filter by tenant in search?**
In the SQL itself: both the vector and keyword queries have `WHERE d.tenant_id = ? AND d.status = 'COMPLETED'`. Tenant isolation is enforced at the query layer, and the tenant comes from the gateway header (validated JWT), never from the request body.

---

## 10. AI / RAG — Generation, Prompting & Escalation

**Q: Why Spring AI instead of the Claude SDK directly?**
Program to an interface, not an implementation. Spring AI's `ChatClient`/`EmbeddingModel` behave identically over Claude, GPT, or Ollama — switching is a Spring profile change, zero code change. Practically: local dev runs Ollama in Docker, free and offline; demo uses Claude. Same code. In real products you switch providers for cost, data-residency compliance, or outages.

**Q: How is the prompt structured?**
Three layers, built in `ChatService.buildPrompt`: (1) system instruction (persona + the hard grounding rule "answer only from these sources"), (2) retrieved context with numbered `[Source 1]`, `[Source 2]` labels, (3) conversation history (last ~10 turns) then the current user question. The numbered labels are what the UI maps to citation chips.

**Q: How do you prevent hallucination?**
Two layers. Prompt-level: the system instruction says answer only from provided context and, if it's not there, say you don't know and offer a support ticket. Retrieval-level: if nothing relevant comes back, the context block literally says "No relevant documents found," and the model is steered to escalate rather than invent an answer.

**Q: How does escalation actually work in the code?**
Two-phase. **Detection**: the model is told to reply with a specific marker phrase — "I don't have enough information…" — when it can't answer. `shouldEscalate()` checks the full response for that marker. **Dispatch**: in the stream's `doOnComplete`, if escalating, `handleEscalation` sets the conversation to ESCALATED and writes a `chat.escalated` outbox row (conversationId, userId, summary, suggestedPriority). ticket-service consumes that event and creates a linked human ticket.

**Q: Isn't string-matching a marker phrase fragile?**
Yes, and I'll own that. It's the pragmatic MVP heuristic. The more robust version is structured output — have the model return JSON with an explicit `confidence`/`canAnswer` field — plus a retrieval-side signal (escalate when the top chunk's similarity is below a threshold like 0.6). Both are noted upgrades; the marker phrase is deliberately simple and good enough to demonstrate the end-to-end escalation flow.

**Q: How do citations work end to end?**
Each chunk has a stable `chunkId` UUID from ingestion. Search returns `ChunkResult` with `chunkId`, `documentId`, `filename`, `chunkIndex`. The prompt labels them `[Source N]`. When the stream completes, the assistant message is saved with its citation refs (as `source_chunks`), and the `done` SSE event carries the full citation list. The frontend renders `[Source N]` as inline numbered chips that expand to show filename + excerpt — the project's signature UI element.

---

## 11. Chat Service & SSE Streaming

**Q: Why SSE instead of WebSocket for the chat stream?**
Token streaming is unidirectional — server pushes tokens. SSE is plain HTTP/1.1, so it traverses proxies/CDNs/load balancers with no upgrade handshake, and the browser's `EventSource` auto-reconnects. WebSocket is bidirectional with more overhead and only pays off if the client sends data mid-stream (e.g. interrupting generation). For read-only streaming, SSE is the right, simpler choice.

**Q: How does streaming not block Tomcat threads?**
The controller creates an `SseEmitter` and returns it in ~1ms; the actual LLM call runs on the `chatExecutor` pool via `@Async`. Spring MVC hands the emitter to Tomcat's async processing, releasing the servlet thread. Tokens are pushed from the async thread. No servlet thread is held during the 10–60s generation — same idea as `DeferredResult`, applied to streaming.

**Q: Walk me through what happens on send-message.**
POST `/conversations/{id}/messages` → controller makes an `SseEmitter`, calls `streamChat` (`@Async`), returns immediately. On the async thread: load + validate conversation is ACTIVE → save the user message → call knowledge-service `/search` for top chunks → fetch last ~10 messages, oldest-first, excluding the just-saved turn → build the 3-layer prompt → `chatClient.prompt().stream().content()` gives a `Flux<String>` → each token `emitter.send(...)` → on complete: save assistant message with citation refs, bump conversation timestamp, check escalation marker, write outbox if escalating, send `done` event with messageId + citations + escalated flag → `emitter.complete()`.

**Q: How does the SecurityContext reach the async thread?**
`SecurityContextHolder` is ThreadLocal — not inherited by child threads. I wrap the executor with `DelegatingSecurityContextAsyncTaskExecutor`, which snapshots the context at dispatch and restores it on the worker. Without it, Spring Security's cleanup on the async thread sees an empty context and throws `AccessDeniedException` after the stream finishes — a race that only shows up under real concurrent load.

**Q: What happens if the client disconnects mid-stream?**
`emitter.send` throws `IOException`; I catch it and log "client disconnected" rather than crashing the worker. The `Flux` subscription continues on the server briefly but the emitter is done. In production I'd also cancel the upstream LLM subscription on disconnect to stop paying for tokens nobody will read — a noted refinement.

**Q: Where do conversation history limits come from?**
Configurable `app.chat.max-history-messages` (default 10). I fetch the last N messages, reverse to oldest-first for prompt order, and drop the current turn. Bounding history controls prompt token cost and latency; unbounded history would blow the context window and slow every call.

---

## 12. Ticket Service & State Machine

**Q: Where do you validate status transitions and why there?**
In the service layer — `TicketService` holds a `Map<TicketStatus, EnumSet<TicketStatus>> VALID_TRANSITIONS`. Not the entity (data container, no business rules), not a DB check constraint (can validate membership but not _which state follows which_), not the controller (HTTP concerns). The service is where business rules live, it's unit-testable in isolation, and changing the rules is a one-map edit.

**Q: What are the states and transitions?**
OPEN → {IN_PROGRESS, ESCALATED, CLOSED}; IN_PROGRESS → {RESOLVED, ESCALATED, OPEN}; RESOLVED → {CLOSED, OPEN}; ESCALATED → {IN_PROGRESS, CLOSED}; CLOSED → {} (terminal). An invalid transition throws `InvalidStatusTransitionException`.

**Q: Why is CLOSED terminal? What if someone wants to reopen?**
Clean SLA tracking. Reopening a resolved ticket makes its time-to-resolution meaningless — it keeps growing across new touches. Instead, a recurrence becomes a new ticket that can reference the old ID: fresh SLA window, immutable history preserved, honest analytics. The code makes it explicit: `CLOSED → EnumSet.noneOf(...)`.

**Q: How is the audit trail kept?**
Every status change writes a `TicketEvent` row (`STATUS_CHANGED`, who, old→new) in the same transaction as the update — plus the outbox `ticket.status-changed` event. So `ticket_events` is the human-readable, permanently-retained audit log, distinct from the `outbox_events` delivery mechanism.

**Q: How does a chat escalation become a ticket?**
chat-service publishes `chat.escalated`; ticket-service's `EscalationEventConsumer` calls `createFromEscalation`, which is idempotent on `conversationId` (skip if a ticket already exists), builds a MEDIUM-priority ticket linked to the conversation, and emits its own `ticket.created` outbox event so notification-service tells the user.

---

## 13. Notification Service & WebSocket

**Q: How do notifications reach the browser?**
notification-service consumes `ticket.created` / `ticket.status-changed` from Kafka, persists a `Notification` row, and pushes it over a STOMP-over-WebSocket connection to that specific user. The frontend subscribes to a user-scoped destination and updates in real time.

**Q: WebSocket for notifications but SSE for chat — why different?**
Notifications are a persistent, multiplexed channel the user keeps open across the whole app to receive arbitrary server-initiated messages — WebSocket/STOMP fits, and STOMP gives per-user destinations and subscription semantics for free. Chat streaming is a single request/response that streams tokens then ends — SSE is simpler and proxy-friendly. Matching transport to interaction shape, not using one hammer for both.

**Q: How do you route a notification to the right user's socket?**
A handshake interceptor + a custom `UserPrincipalHandshakeHandler` bind the authenticated user ID as the WebSocket `Principal` at connection time, so I can send to a user-specific destination. The identity again originates from the gateway-validated token.

**Q: How does it dedupe Kafka events?**
A `processed_events` table keyed by `eventId`. Before handling, check for the ID; after handling, record it in the same transaction. At-least-once delivery + this check = effectively-once notifications, so a Kafka redelivery doesn't double-notify.

**Q: What happens to a notification if the user is offline?**
It's persisted in `notification_db` regardless of socket state, so when they reconnect the frontend can fetch unread ones. The WebSocket push is best-effort real-time delivery; the DB row is the durable source of truth.

---

## 14. Frontend

**Q: Why TanStack Query over Redux?**
They solve different problems. Redux is for _client_ state — UI toggles, form state, preferences. API data is _server_ state: it has a remote source of truth, goes stale, is fetched by many components, and needs background sync. TanStack Query gives caching, refetch-on-focus, request dedup (two components, one HTTP call), loading/error states, and optimistic updates out of the box. Using Redux for server state is rebuilding all that by hand.

**Q: Why no inline fetch in components?**
Separation of concerns. One hook file per resource per feature. If a URL or shape changes, I edit one hook, not every component. Components become pure presentation — declare the data they need, render it — and are trivially testable by mocking the hook instead of `fetch`.

**Q: How is the frontend structured?**
Feature folders mirroring the backend boundaries: `features/chat`, `features/tickets`, `features/knowledge`, `features/notifications`, `features/auth`, plus `app/` (shell, routing, theme) and `shared/` (design tokens, reusable components). It's a real multi-page app with routes (`/chat/:id`, `/tickets/:id`, etc.), not tabs-in-a-page.

**Q: Tell me about the design system.**
Custom Tailwind with locked design tokens — no component library. A defined palette (ink, paper, deep teal primary, warm amber reserved strictly for status/priority), IBM Plex Sans for UI and IBM Plex Mono for data (ticket IDs, timestamps, citation refs), a consistent 6px radius, and both light/dark themes from one shared token object where the accent shifts slightly warmer in dark mode. The signature element is the expandable numbered citation chip in chat.

**Q: How does the frontend render a streaming response?**
It opens an `EventSource` to the SSE endpoint, appends each `data:` token to the message as it arrives, and on the `done` event reads the citation list + escalation flag to render citation chips and, if escalated, a link to the created ticket.

---

## 15. Observability

**Q: What's your observability story?**
Every service exposes Spring Boot Actuator + Micrometer at `/actuator/health` and `/actuator/prometheus`. Logs are structured JSON (Logback) carrying `traceId`, `tenantId`, `userId` on every line. Locally there's an optional stack: Prometheus scrapes all services, Grafana dashboards (request rate, p95 latency, error rate per service, JVM heap, HikariCP pool, plus a RAG dashboard for ingestion queue depth / embedding latency / retrieval hit rate), and Loki + Promtail for log aggregation.

**Q: What are the three pillars, and which are you missing?**
Metrics (Prometheus/Micrometer — have it), logs (structured JSON + Loki — have it), traces (distributed tracing — **missing**). The honest gap is the third pillar: no OpenTelemetry/Tempo yet, so I can't follow one request across service hops. That's my top "with more time" item because the chat path spans gateway → chat → knowledge → LLM and tracing is where you'd actually debug latency.

**Q: Why put `tenantId`/`userId` on every log line?**
So logs are filterable by tenant and user during an incident — you can isolate one tenant's failing requests without grepping blindly. It's the log-side complement to tracing: even without full traces, structured context lets you reconstruct what one user experienced.

**Q: Cloud observability?**
CloudWatch Container Insights + CloudWatch Logs on ECS; OpenTelemetry/Tempo tracing is a stretch goal, not MVP. I kept the local stack (Prometheus/Grafana/Loki) separate from cloud on purpose — different tools where each is the native fit.

---

## 16. Docker, Infra & Deployment

**Q: What runs in your docker-compose?**
Postgres, Redis, Keycloak, MinIO (+ an init container to create buckets), Ollama, Kafka, and the six services — auth, gateway, ticket, knowledge, chat, notification. Named volumes persist Postgres/Redis/Keycloak/MinIO/Ollama/Kafka data across restarts. Everything's on one bridge network.

**Q: Why MinIO and Ollama locally?**
Cost and offline dev. MinIO is S3-API-compatible, so the same AWS SDK code hits MinIO locally and real S3 in the cloud — swap the endpoint, nothing else. Ollama runs embeddings + chat locally for free with no external API calls, so my dev loop and any tests never hit the paid Claude API. Claude is opt-in via a separate profile for demos only.

**Q: How are the images built?**
Multi-stage Dockerfiles: a Maven/JDK stage compiles the jar, a slim JRE stage runs it. Keeps the runtime image small and free of build tooling. Every service must have a Dockerfile, `/actuator/health`, OpenAPI docs, and a compose entry before I consider it "done."

**Q: What's the AWS plan and its cost trade-offs?**
ECS Fargate for services, S3 + CloudFront for the frontend, RDS Postgres on demand. Cost discipline is explicit: spin AWS up briefly for a demo, tear it down. Prefer containers in public subnets with tight security groups over a NAT Gateway (always-on cost), and self-hosted Postgres/Kafka containers over RDS/MSK where reasonable for a demo — while noting in comments that real prod would use RDS Multi-AZ / MSK. I flag anything that introduces always-on cost (NAT, RDS, MSK, ALB) so it's a conscious decision.

**Q: How does a service find another service?**
In compose, by service name over the Docker network (chat-service → `http://knowledge-service:...`). On ECS it'd be service discovery / DNS. Services never hardcode IPs; the base URL is config.

---

## 17. Testing & Quality (Honest Gaps)

> Interviewers _will_ ask about testing. Be honest and show you know what _should_ exist.

**Q: How is this tested?**
Honestly — there are no automated tests in the repo yet; verification so far has been manual end-to-end (create a ticket, watch the outbox log publish 5s later; upload a PDF, watch ingestion complete; run a chat and see tokens stream). I'm not going to pretend otherwise. What I _can_ do is lay out exactly the test strategy this architecture needs, because the code was written to be testable — service-layer business logic, constructor injection, no field `@Autowired`.

**Q: So what would the test pyramid look like here?**

- **Unit**: `VALID_TRANSITIONS` state machine, RRF merge math, the chunking algorithm (boundary/overlap edge cases), escalation detection — all pure logic, no Spring context.
- **Slice**: `@DataJpaTest` for repositories/queries (tenant filtering, `findByIdAndTenantId`), `@WebMvcTest` for controllers + `@PreAuthorize`.
- **Integration**: Testcontainers for Postgres+pgvector and Kafka — verify the outbox actually publishes, and that consumers are idempotent (deliver the same event twice, assert one effect).
- **Contract**: between chat-service and knowledge-service's `/search`.
- **E2E**: a happy-path smoke test through the gateway.

**Q: What's the single most important test to write first?**
Consumer idempotency, with Testcontainers Kafka: publish the same event twice and assert exactly one ticket / one notification. That's the correctness property the whole at-least-once design hinges on, and it's the bug that's invisible until production.

**Q: Why didn't you just add tests?**
Time-boxing against the build order — the goal was demonstrating the architecture end-to-end across six services first. I'd rather be honest that tests are the top quality gap than ship shallow tests that assert getters. If this were real prod, no feature merges without the idempotency and outbox integration tests above.

---

## 18. Scaling & Production-Readiness

**Q: How would you scale if traffic 10×'d?**
Per service. ticket-service and auth-service are stateless REST — scale horizontally behind the LB. notification-service — more instances in one consumer group, Kafka redistributes partitions. knowledge-service ingestion — add partitions so more workers embed in parallel. chat-service scales horizontally, but SSE connections are stateful, so I'd need sticky sessions or externalize connection state. pgvector — read replicas for search; a dedicated vector DB at very high vector counts.

**Q: What's the biggest bottleneck / risk?**
The synchronous chat path has the most dependencies in one request: SSE lifecycle + knowledge-service REST + LLM call + (Redis). The LLM latency is the unpredictable one. First thing I'd harden is a circuit breaker + timeout on the LLM and retrieval calls with graceful degradation — respond with a clear error and an immediate escalation offer instead of hanging.

**Q: What would you add before calling this production-ready?**
In priority: automated tests (esp. idempotency + outbox integration), distributed tracing (OpenTelemetry), circuit breakers on chat's downstream calls, a Kafka dead-letter topic with retry policy, and cancel-on-disconnect for the LLM stream. Then structured output for escalation and semantic chunking for retrieval quality.

**Q: How do you keep an eye on RAG quality specifically?**
The RAG Grafana dashboard tracks ingestion queue depth, embedding latency, and retrieval hit rate. The next step is a feedback loop — thumbs up/down on answers feeding a re-ranking signal — plus offline evaluation of retrieval (do the right chunks show up for a labeled question set). Retrieval quality is measurable, and I'd measure it rather than eyeball it.

---

## 19. Trade-offs & "What Would You Do Differently"

**Q: What's the hardest engineering problem you solved here?**
The outbox pattern done correctly. Getting dual-write right means reasoning through every failure mode: publish succeeds but mark-published fails → duplicate on retry → consumers must be idempotent; poller crashes mid-flight → unpublished rows retried → again needs idempotency. The consistency guarantee only holds if _all_ of those are handled, and getting it wrong is invisible until a production failure. That forced the idempotent-consumer design across the whole system.

**Q: What would you do differently if starting over?**
Write the idempotency and outbox integration tests _first_, alongside the pattern — because that's the code where a subtle bug is catastrophic and silent. And I'd introduce distributed tracing from day one instead of bolting it on, since the multi-hop chat path is exactly where you need it and retrofitting trace context is more painful than starting with it.

**Q: Where did you deliberately choose the "worse" option, and why?**
Fixed-size chunking over semantic, and marker-phrase escalation over structured output. Both are simpler and demonstrably "good enough" to show the end-to-end flow, and both have a clear, articulated upgrade path. The point of the project is defensible reasoning, and "I chose the simple version knowing exactly how I'd make it better" _is_ the defensible answer.

**Q: What part of the architecture are you least sure about?**
The header-trust boundary. It's clean and standard, but it rests entirely on services being unreachable except through the gateway. In this dev setup they're all on one Docker network with no network-level enforcement, so the security guarantee is aspirational until I add private subnets / mTLS. I'd rather name that assumption than let an interviewer catch it.

**Q: If you had to cut this to a monolith, what would you keep?**
The domain boundaries as module boundaries (a modular monolith), the outbox pattern (dual-write is still a problem in-process the moment you add Kafka), the RAG pipeline design, and the gateway-style auth at the edge. I'd drop the network hops and separate deployments. That'd honestly be the _right_ first version for a real one-team product — micro is the demonstration choice.

---

## 20. Behavioral / Project-Level

**Q: Why did you build this?**
To demonstrate production-grade distributed-systems patterns end to end — not feature count. I wanted one project where I could speak concretely about the outbox pattern, event-driven design, RAG, streaming, and an auth trust boundary, with real code behind every claim, rather than name-dropping patterns I'd only read about.

**Q: How did you decide the tech stack?**
It's fixed for resume/interview relevance: Java 21 + Spring Boot, Spring Cloud Gateway, Kafka, Postgres/pgvector, Spring AI, React + TypeScript, Docker, ECS. Some choices are as much about "widely-used, hireable stack" as pure technical optimum — and I'm upfront that that's a legitimate reason for a portfolio project.

**Q: How did you manage scope as one developer?**
A locked build order: auth + gateway first (the security spine), then ticket CRUD + outbox, then frontend shell, then knowledge-service, then chat/RAG, then Kafka wiring + notifications, then full compose, then AWS on-demand, then observability + load testing. Each service isn't "done" until it has a Dockerfile, health check, OpenAPI docs, and a compose entry. That definition-of-done kept me from leaving half-finished services behind.

**Q: What did you learn?**
That the hard part of microservices isn't the services — it's the _seams_: dual writes, idempotency, ordering, trust boundaries, async/transaction interactions. Most of my hardest bugs (the async-before-commit race, the SecurityContext not propagating to async threads) lived in those seams, not in business logic.

**Q: How do you decide when a pattern is worth its complexity?**
I ask what failure it prevents and whether that failure is real here. Outbox prevents silent event loss on dual writes — real, so it's worth it. A dedicated vector DB prevents scaling pain at tens of millions of vectors — not real at my scale, so pgvector wins. The cost of a pattern is only justified by a failure mode you'll actually hit.

---

## 21. Rapid-Fire Concept Check

Short answers for concepts an interviewer may drill:

- **CAP for your system?** Per-service Postgres is CP. Kafka + outbox makes cross-service consistency _eventual_ — I chose availability + eventual consistency across services over distributed transactions.
- **Idempotency vs. exactly-once?** Idempotency = same operation applied twice has the same effect. Exactly-once delivery is hard/expensive; at-least-once + idempotent consumers gives _effectively_-once, which is what I built.
- **Optimistic vs. pessimistic locking?** Optimistic assumes rare conflicts, checks a `@Version` on write, retries on collision — no locks held. Pessimistic locks the row up front. I use optimistic because ingestion work is long and I don't want to hold locks.
- **Cosine similarity vs. Euclidean for embeddings?** Cosine — it measures direction/semantic orientation and ignores magnitude, which is what you want for text embeddings. pgvector's `<=>` is cosine distance.
- **HNSW?** Hierarchical Navigable Small World — an approximate-nearest-neighbor graph index that makes vector search ~O(log n) instead of scanning every row.
- **Why 768 dims?** That's `nomic-embed-text`'s output dimensionality; swapping to OpenAI would be 1536, which is exactly why embeddings live in their own table.
- **SSE vs. WebSocket in one line?** SSE = unidirectional server→client over plain HTTP with auto-reconnect; WebSocket = bidirectional after an upgrade handshake. Streaming tokens → SSE; persistent notification channel → WebSocket.
- **At-least-once vs at-most-once?** At-least-once risks duplicates (retry on uncertainty); at-most-once risks loss (never retry). I chose at-least-once + dedup because losing a notification/event is worse than a harmless duplicate.
- **Consumer group?** A set of consumers sharing a subscription; Kafka assigns each partition to one consumer in the group. One group per service = each service processes every event once (barring redelivery).
- **JWT vs session?** JWT is stateless/self-contained — the gateway validates the signature without a session store; the trade-off is you can't trivially revoke one before expiry, hence short-lived access tokens + refresh.
- **JWKS?** Keycloak's published set of public keys; the gateway caches them and validates JWT signatures locally instead of calling Keycloak per request.
- **Why `k=60` in RRF?** Empirical constant from the original RRF paper that dampens how much a single top rank dominates the fused score.
- **`@Transactional(readOnly=true)`?** Hints the driver/ORM it's a read-only tx (no dirty checking/flush) — a small optimization and a correctness guardrail on query methods.
- **Reactive gateway, blocking services — contradiction?** No — reactive for I/O-bound proxying, blocking for straightforward DB work. Match the model to the workload.

---

_Grounded in the actual code as of the current build. If you claim something in an interview, make sure it's in the repo — every answer here maps to real files (`JwtClaimsExtractionFilter`, `TicketService.VALID_TRANSITIONS`, `SearchService.reciprocalRankFusion`, `IngestionService`, `ChatService.streamChat`, the outbox pollers, `processed_events`)._
