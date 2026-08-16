# Interview Q&A

> Organized by topic. These are real questions you should expect. Answers are direct — say these out loud and make them yours.

---

## Microservices & Architecture

**Q: Walk me through this project at a high level.**

A: It's an enterprise knowledge assistant combined with a support ticketing system. Users chat with an AI that answers from company documents with cited sources. When the AI can't resolve something — either it signals low confidence or the retrieved content scores below my similarity threshold — it auto-escalates to a human support ticket. The backend is six Spring Boot microservices on Java 21, connected via REST for synchronous calls and Kafka for event-driven side effects. The frontend is React with TypeScript, and the AI pipeline uses Spring AI abstracting Claude or Ollama depending on the environment.

---

**Q: Why microservices for a portfolio project?**

A: Two real reasons. First, different scaling profiles — knowledge ingestion is async, CPU-heavy batch work while chat is synchronous, latency-sensitive with open SSE connections. You can't scale those independently in a monolith. Second, this project exists to demonstrate distributed systems patterns. Microservices let me show the outbox pattern, Kafka event-driven design, database-per-service isolation, and a proper API gateway trust boundary. The honest trade-off I acknowledge: for a single-developer project, a modular monolith would deliver the MVP faster. I chose microservices deliberately for demonstration, not convenience.

---

**Q: What's the difference between a microservices architecture and a distributed monolith?**

A: A distributed monolith is when you split services but keep the coupling — they share a database, call each other synchronously everywhere, or must deploy together. You get the operational complexity of microservices with none of the benefits. I avoided it through three hard rules: no service reads another's database tables, side effects go through Kafka so services don't need to know each other exist, and services are organized around domain boundaries (chat vs tickets vs knowledge) not technical layers.

---

**Q: How do services communicate?**

A: Two patterns. Synchronous REST when the caller needs the result before proceeding — chat-service calls knowledge-service's search endpoint because it needs the chunks to build the prompt. Asynchronous Kafka when the caller doesn't care who reacts or when — ticket-service publishes ticket.created and doesn't wait to hear back from notification-service. The rule: if you need the response, use REST. If you're firing a side effect, use Kafka.

---

**Q: How do you handle a downstream service being unavailable?**

A: For Kafka: the outbox pattern means events survive Kafka downtime — they wait in the DB and are published when Kafka recovers. For REST: I use Resilience4j circuit breakers. If knowledge-service starts timing out, chat-service trips the circuit and fails fast rather than letting threads pile up. This prevents cascade failures. The fallback behavior in chat would be to tell the user the knowledge base is temporarily unavailable rather than hanging indefinitely.

---

## Ticket Service — Status & Workflow

**Q: Where do you validate ticket status transitions, and why there?**

A: In the service layer — `TicketService` holds a `Map<TicketStatus, EnumSet<TicketStatus>>` called `VALID_TRANSITIONS`. Not in the entity, not in a database check constraint, and not in the controller. The entity is a data container — it stores state but shouldn't enforce sequencing rules. A DB check constraint can validate that a value is a known member of an enum but can't enforce *which values can follow which*. The controller is for HTTP concerns. The service is the right place because it's where business rules live, it's testable in isolation, and if the rules change I change one map — not scattered annotation logic or migration scripts.

---

**Q: Why is CLOSED a terminal state? What if a user wants to reopen a closed ticket?**

A: Intentional design for clean SLA tracking. If a resolved ticket is reopened, the time-to-resolution metric for the original ticket becomes meaningless — it keeps growing as agents add more touches to what's supposed to be a closed issue. Instead, if a closed ticket becomes relevant again, the agent creates a new ticket and optionally references the old ticket ID. This gives a clean start for the new SLA window, preserves the full history of the original ticket as an immutable record, and keeps analytics honest. The code makes this explicit: `CLOSED → EnumSet.noneOf(TicketStatus.class)` — no valid outbound transitions.

---

**Q: Why did you use VARCHAR for status/priority instead of a PostgreSQL enum type?**

A: PostgreSQL `ALTER TYPE ADD VALUE` — the command for adding a new value to a native enum — can't run inside a transaction in Postgres and requires an exclusive table lock in older versions. That means adding a new ticket status (say, `ON_HOLD`) requires a downtime migration. With VARCHAR + a CHECK constraint, adding a new status is a transactional `ALTER TABLE ... DROP CONSTRAINT ... ADD CONSTRAINT` — can run online. The trade-off: slightly weaker DB-level type safety, but Hibernate's `@Enumerated(EnumType.STRING)` and the Spring validation layer enforce the valid values before anything reaches the DB anyway.

---

**Q: Why are there two tables — `outbox_events` and `ticket_events`? Why not one?**

A: Different purposes, different query patterns, different retention policies. The outbox table is a delivery mechanism — write once, mark published, never read for business logic. Its lifecycle ends once the event reaches Kafka. The ticket events table is an audit trail — read by agents, displayed in ticket history, kept indefinitely for compliance. If a bug in the poller wiped the outbox table, that would be a delivery problem — you'd replay from the audit log. If someone wiped the audit log, that's a compliance problem — you can't reconstruct history from the outbox (which gets marked published and is semantically done). Merging them would mean your audit trail has a `published` column that makes no sense contextually, and your outbox queries would scan audit-only rows.

---

**Q: What does your outbox poller do in Phase 2, and how does it change in Phase 6?**

A: In Phase 2, the poller reads unpublished outbox events, logs them (`log.info("Outbox → Kafka [{}]...")`), and marks them published. This simulates the behavior and proves the transaction semantics are correct — you can see events appear in the log 5 seconds after creating a ticket. In Phase 6, the single log line is replaced with `kafkaTemplate.send(event.getEventType(), event.getAggregateId(), event.getPayload())`. Everything else — the scheduling, the query, the mark-published logic, the at-least-once retry guarantee — stays identical. That's the point of building the outbox structure first: Kafka becomes a configuration swap, not a structural change.

---

## Data & Database

**Q: Explain database-per-service and why it matters.**

A: Each service owns its own schema. No service can write a JOIN across service boundaries — cross-service data access goes through REST calls. This gives schema autonomy: ticket-service can add columns, change types, or drop tables without coordinating with knowledge-service. In a shared database, every migration is a cross-team negotiation and a broken query in one service can reveal schema details to all others. It also prevents what I call the "lazy join" — where a developer JOINs across service schemas because it's easy, creating invisible tight coupling that makes services impossible to split later.

---

**Q: Explain the outbox pattern and why you used it.**

A: The outbox pattern solves the dual-write problem. I need to save a ticket to the database AND publish a Kafka event. If I do them as two separate operations, either can fail independently. DB succeeds but Kafka is down — the event is lost forever, notification-service never finds out. Or Kafka succeeds but the DB rolls back — I've announced a change that doesn't exist.

The fix: write the business entity and an outbox row in a single database transaction. A separate scheduled process reads unpublished outbox rows and sends them to Kafka, then marks them published. The guarantee: the business change and the outbox row either both commit or both roll back — you can never have a committed DB change without a corresponding pending event.

---

**Q: Why pgvector instead of Pinecone or Qdrant?**

A: For this data volume — thousands of document chunks, not millions — pgvector performs well and I don't need another piece of infrastructure. The chunk metadata is already in Postgres so vectors co-located there means no cross-DB lookups in the hybrid search merge step. The trade-off is real: at tens of millions of vectors, purpose-built vector DBs have better ANN index structures (HNSW tuned for vector workloads, not general DB use) and significantly better query performance. I'd migrate when the data scale justifies the operational complexity.

---

**Q: How does your hybrid search work?**

A: Two parallel searches. Vector cosine similarity in pgvector — semantic meaning, handles paraphrasing. PostgreSQL full-text search with tsvector — exact keyword matching, handles product names, ticket IDs, version numbers. Then I merge with Reciprocal Rank Fusion: each document's combined score is the sum of `1 / (rank + k)` across both ranked lists. Documents that appear high in either list score strongly. Re-sort by RRF score, return top-K. Pure vector search misses exact matches; pure keyword search misses semantic queries. Hybrid gives you both.

---

## AI & RAG

**Q: What is RAG and why not fine-tuning?**

A: RAG — Retrieval-Augmented Generation — retrieves relevant document passages at query time and injects them into the LLM prompt. The model answers from those retrieved passages, not from training data. Fine-tuning bakes knowledge into model weights: you must re-run it every time documents change (expensive, needs GPU infrastructure), the model can still hallucinate, and you can't easily audit which source generated an answer. RAG is dynamic — documents update immediately when re-indexed — auditable because I can cite the exact chunk used, and it actively reduces hallucination because the system prompt says "answer only from the provided context, say you don't know if the answer isn't there."

---

**Q: How do you prevent hallucination?**

A: Two layers. At the prompt level: the system instruction is "Answer only using the provided context below. If the context doesn't contain the answer, say you don't know and suggest creating a support ticket." The model is explicitly not allowed to draw on training knowledge for factual claims. At the retrieval level: if all retrieved chunks score below my similarity threshold (I use 0.6 cosine similarity), the system treats it as "no relevant content found" and auto-escalates instead of generating a low-confidence answer.

---

**Q: Why Spring AI instead of calling the Claude API directly?**

A: Programming to an interface instead of an implementation — standard OOP applied to AI providers. Spring AI's `ChatClient` and `EmbeddingModel` abstractions work identically whether the backend is Claude, GPT-4, or Ollama. Switching providers is a Spring profile config change, zero code change. Practically: local dev runs Ollama in Docker, completely free, works offline. Demo uses Claude. Same code, different config. In a real product you might need to switch models for cost, regulatory compliance (data residency), or because a provider has an outage.

---

**Q: How do you handle when the AI doesn't have enough information?**

A: Two independent escalation signals. If the maximum cosine similarity score across all retrieved chunks is below threshold — the knowledge base simply doesn't have relevant content — the system auto-escalates. If the model's structured output includes a low-confidence marker, that also triggers escalation. Either signal publishes a `chat.escalated` Kafka event (via outbox), ticket-service creates a human-handled ticket linked to the conversation, and the user gets an in-app notification that their issue has been escalated.

---

**Q: Walk me through the ingestion pipeline in detail.**

A: Five sequential steps, all async on a dedicated `ingestionExecutor` thread pool (core=2, max=4): (1) Store the raw PDF in S3 (MinIO locally), return HTTP 201 immediately with PENDING status. (2) Apache Tika's `AutoDetectParser` streams the PDF from S3 and extracts plain text — Tika handles PDF structure, images with no text, multi-column layout. (3) Fixed-size chunking at ~500 tokens (2000 chars) with 200-char overlap. Sentence-boundary detection tries to break at the last period or newline in the final half of the window rather than mid-sentence. (4) Each chunk is passed to Spring AI's `EmbeddingModel` — Ollama locally with `nomic-embed-text` (768 dims), swap to OpenAI via config in production. Vectors are written to pgvector via `JdbcTemplate` with a `?::vector` cast — Hibernate can't map `float[]` to the pgvector type. (5) In a single `@Transactional` call: update document status to COMPLETED, record chunk count, write `document.ingested` to the outbox table. The outbox poller publishes it to Kafka 5 seconds later.

---

**Q: Why is `document.ingested` in the outbox but not written atomically with the embeddings?**

A: The embeddings are written per-chunk in short individual transactions (short to avoid holding a DB connection open during Ollama inference). The `document.ingested` event is written in the final `completeIngestion()` transaction — along with the document status update to COMPLETED. That one transaction is atomic: either the document is COMPLETED and the event is in the outbox, or neither happened. The per-chunk transactions before that are durable work but don't affect the event semantics — even if partial chunks are written and then the job fails, the document stays FAILED and no event is emitted.

---

**Q: How does hybrid search work and why not just vector search?**

A: The search calls two queries in parallel: (1) Vector search — embed the query with the same model used at ingestion time, then `ORDER BY embedding <=> ?::vector` using the cosine distance operator. The HNSW index makes this O(log n) rather than O(n). (2) Keyword search — PostgreSQL full-text with `tsvector/tsquery`, using `plainto_tsquery` to handle natural language queries and `ts_rank` for scoring. The two result lists are merged via Reciprocal Rank Fusion: `score = Σ 1/(rank + 1 + k)` where k=60 (from Cormack et al. 2009). RRF rewards chunks that appear in both lists. Pure vector search handles semantic paraphrasing but misses exact terms (product names, ticket IDs, version numbers). Pure keyword search misses paraphrases but is exact on literals. Hybrid with RRF gets both — which is why it outperforms either approach alone in production RAG systems.

---

**Q: Why is there a separate `chunk_embeddings` table instead of an embedding column on `document_chunks`?**

A: Three reasons: (1) Different query patterns — embeddings are never `SELECT *`'d; they're only accessed via the `<=>` operator in vector search. Keeping them separate avoids fetching 768 floats on every chunk read. (2) Re-embedding isolation — if you switch from nomic-embed-text (768 dims) to OpenAI (1536 dims), you update `chunk_embeddings` only; the source text in `document_chunks` is unchanged. (3) Future multi-model support — one chunk could have multiple embedding rows from different models, enabling A/B testing of retrieval quality without re-ingesting documents.

---

**Q: What's the async-before-commit race condition and how did you fix it?**

A: If you call an `@Async` method from inside a `@Transactional` method, the async thread may start executing before the transaction commits. The async thread opens a new database connection (new transaction), tries to load the entity you just saved, and gets a "not found" error because the row isn't visible outside the original uncommitted transaction. The fix: register an `afterCommit` synchronization hook using `TransactionSynchronizationManager`. The async dispatch only fires after the enclosing transaction commits, guaranteeing the row is visible. This is a subtle but frequent bug in Spring microservices — the incorrect pattern passes all unit tests because tests typically don't run async in a realistic threading model.

---

## Chat Service & Streaming

**Q: Why SSE instead of WebSocket for the chat stream?**

A: LLM token streaming is unidirectional — server pushes tokens to the client. WebSocket is bidirectional and carries the overhead of a protocol upgrade, ping/pong keep-alives, and explicit frame handling. SSE is HTTP/1.1, so it works through proxies, CDNs, and load balancers without special configuration. The browser's native `EventSource` API handles reconnect automatically on disconnect. WebSocket would make sense if the client needed to send data mid-stream (e.g., interrupting generation) — for read-only streaming, SSE is the right choice.

---

**Q: How does the SSE endpoint avoid blocking Tomcat servlet threads?**

A: The controller returns a `SseEmitter` immediately after creating it — a ~1ms operation. The actual LLM call and token streaming happen on a `chatExecutor` thread pool (`@Async`). Spring MVC registers the SseEmitter with Tomcat's async processing, which releases the servlet thread for new requests. The async thread sends tokens through the emitter. No servlet thread is blocked during the 10-60 seconds of LLM generation — it's the same idea as a `DeferredResult`, applied to a streaming response.

---

**Q: How does SecurityContext propagate to async threads?**

A: `SecurityContextHolder` uses `ThreadLocal` by default — it's per-thread and not inherited by child threads. When the request thread's filter chain runs `SecurityContextHolder.clearContext()` in its finally block, the async thread needs its own copy. I wrap the `ThreadPoolTaskExecutor` with `DelegatingSecurityContextAsyncTaskExecutor`, which snapshots the current SecurityContext at task dispatch time and restores it on the worker thread before executing the task. Without this, Spring Security's cleanup path on the async thread gets an empty SecurityContext and throws `AccessDeniedException` after the stream completes — a race condition that only surfaces in production under real concurrent load.

---

**Q: Walk me through exactly what happens when a user sends a chat message.**

A: Nine steps: (1) POST to `/conversations/{id}/messages` hits ChatController, which creates an SseEmitter and calls `chatService.streamChat()` — this dispatches to chatExecutor and returns in ~1ms. (2) The async thread loads the conversation and validates it's ACTIVE. (3) Saves the user's message to the messages table. (4) Calls knowledge-service's `/search` endpoint — returns the top-5 chunks ranked by RRF hybrid score. (5) Fetches last 10 messages for conversation history. (6) Builds the prompt: CONTEXT (numbered [Source N] chunks) + HISTORY + USER. (7) Calls Spring AI's `ChatClient.stream().content()`, which calls Ollama or Claude and gets back a `Flux<String>`. (8) For each token: `emitter.send(event().data(token))` — client sees `data: <token>\n\n`. (9) On stream complete: saves assistant message with source_chunks JSONB, checks for escalation marker, writes outbox event if escalated, sends `event: done\ndata: {messageId, citations, escalated, escalatedTicketId}`.

---

**Q: How do citations work end-to-end?**

A: At ingestion time, each chunk gets a stable `chunkId` UUID. At retrieval time, the search endpoint returns `ChunkResult` with `chunkId`, `documentId`, `filename`, `chunkIndex`. The chat prompt labels these as `[Source 1]`, `[Source 2]`, etc. The system prompt instructs the model to use this notation when it draws from a source. When the stream completes, the assistant message is saved with `source_chunks` as a JSONB array containing all retrieved chunks — not just the ones the model cited. The `done` SSE event includes the full citations list. The frontend maps `[Source 1]` mentions in the rendered text to the first citation in the array, rendering them as inline numbered chips that expand to show filename, chunk index, and a text excerpt on hover.

---

**Q: How does the escalation flow work?**

A: Two-phase: detection and dispatch. Detection: the system prompt instructs the model to respond with a specific phrase — `"I don't have enough information in the knowledge base to answer that. I'll escalate this to a support agent."` — when it can't answer from context. `shouldEscalate()` checks for this phrase in the full response string. Dispatch: in the `doOnComplete` callback, if `shouldEscalate` is true, I call `handleEscalation()` which (a) sets the conversation status to ESCALATED, (b) writes a `chat.escalated` outbox event with conversationId, userId, summary, and suggestedPriority. In Phase 6, ticket-service will consume this event and create a support ticket, writing back the ticketId so the chat conversation can surface a link to the ticket.

---

## Auth & Security

**Q: Explain your auth flow end to end.**

A: Frontend redirects to Keycloak for Authorization Code + PKCE login. After the user authenticates, Keycloak returns an auth code. The frontend exchanges it for tokens — PKCE's code_verifier is included to prove the exchange is from the original requester. The access token (short-lived JWT) goes into JavaScript memory, never localStorage. The refresh token goes into an httpOnly cookie, not accessible to JavaScript.

Every API call includes the access token as a Bearer header. The api-gateway validates the JWT signature against Keycloak's JWKS endpoint (cached public keys, not a per-request Keycloak call). The gateway extracts the userId and tenantId claims and forwards them as trusted internal headers. Downstream services trust these headers and do no JWT validation themselves — the gateway is the sole trust boundary.

---

**Q: What is PKCE and why is it required for SPAs?**

A: PKCE prevents authorization code interception. Without it, an attacker who intercepts the auth code — via logs, shared device, malicious redirect — can exchange it for tokens. PKCE ties the exchange to a secret only the original requester has: the frontend generates a random `code_verifier`, hashes it to a `code_challenge`, and sends the challenge in the initial auth request. When exchanging the code for tokens, it must provide the original `code_verifier`. An attacker with the code but not the verifier can't complete the exchange. SPAs require PKCE because they can't keep a `client_secret` confidential — it would be visible in the JavaScript bundle.

---

**Q: Why not store the access token in localStorage?**

A: LocalStorage is readable by any JavaScript running on the page. A single XSS vulnerability — one injected script tag from a compromised dependency or ad network — can read localStorage and exfiltrate the token. Memory storage means the token exists only in a JavaScript variable in the current page execution context; injected scripts can't access other closures. The downside is the token disappears on page refresh, but that's handled by silent token refresh using the httpOnly refresh cookie.

---

## Kafka

**Q: What is the dual-write problem?**

A: When a service must write to two separate systems — database and Kafka — they are two independent I/O operations. Any failure between them leaves the systems in different states. Database write succeeds, Kafka crashes — your data changed but the event was never published. Kafka write succeeds, database rolls back — you announced a change that doesn't exist. The outbox pattern solves this by making both writes local to the database in a single transaction. The Kafka publication becomes a consequence of a committed DB row, not a separate I/O call.

---

**Q: How do you handle duplicate Kafka messages?**

A: Kafka provides at-least-once delivery — network retries and consumer restarts can deliver the same message more than once. My consumers are idempotent: each event has a unique ID, and before processing, the consumer checks a processed-events table for that ID. If it's already there, skip. If not, process and record the ID in the same transaction as the business effect. This gives effectively-once semantics: duplicates are detected and ignored. True exactly-once requires Kafka transactions — I note this as the production upgrade path.

---

**Q: Why does notification-service have no inbound REST API?**

A: By design, to enforce the event-driven boundary. If notification-service exposed REST endpoints, other services could call it directly, creating coupling. With Kafka as the only input, notification-service is completely decoupled — producers don't know it exists. Adding a new event type means adding a Kafka consumer, not adding a REST endpoint that producers then need to discover and call. It also simplifies the service: it does one thing — consume events and push notifications.

---

## Frontend

**Q: Why TanStack React Query instead of Redux?**

A: Redux is the right tool for client-side state — UI toggles, form state, user preferences that live only in the browser. API data is server state: it has a source of truth on the server, can become stale, can be fetched by multiple components simultaneously, and needs background synchronization. TanStack React Query handles all of this: automatic caching, background refetch on window focus, request deduplication (two components fetching the same tickets = one HTTP call), loading and error states, and optimistic updates. Using Redux for server state means manually building a cache with more boilerplate and the same outcome.

---

**Q: Why no inline fetch calls in components?**

A: Separation of concerns. If the API URL changes, the data shape changes, or I want to add caching behavior, I change it in one hook file — not in every component that uses that data. Components become pure presentation: they declare what data they need via a hook, receive it, and render. This also makes components trivially testable — mock the hook, don't mock fetch.

---

## General System Design

**Q: How would you scale this if traffic 10x'd?**

A: Per service: chat-service scales horizontally, but SSE connections are stateful so I'd need sticky sessions or migrate SSE connection state to Redis. knowledge-service ingestion scales by adding partitions to the Kafka topic it uses as a job queue. ticket-service is stateless REST — horizontal scale behind the load balancer trivially. notification-service — multiple instances behind one consumer group, Kafka auto-distributes partitions. pgvector: read replicas for search queries. At very high scale: dedicated vector DB, CDN caching for static knowledge base responses.

---

**Q: What would you add with more time?**

A: In priority order: distributed tracing with OpenTelemetry (currently missing the third pillar of observability), thumbs up/down feedback on AI answers (feeds a re-ranking signal to improve retrieval), semantic chunking instead of fixed-size (better retrieval quality), LLM fallback chain (if Claude is down, fall back to GPT-4 then Ollama), and an admin analytics dashboard showing query volume, escalation rates, and most-searched topics.

---

**Q: What is the biggest technical risk in this architecture?**

A: The chat pipeline has the most dependencies in a single synchronous path: SSE connection management + knowledge-service REST call + LLM API call + Redis cache. Any of those can degrade the user experience. The LLM call in particular is unpredictable in latency. I'd prioritize adding circuit breakers on the LLM call with a graceful degradation mode — if retrieval or LLM fails, respond with a clear error and immediate escalation offer rather than a hanging request.

---

**Q: What's the hardest engineering problem you solved here?**

A: The outbox pattern implementation. Getting the dual-write problem right required thinking carefully about all failure modes: what happens if the Kafka publish succeeds but the DB update (marking as published) fails — you get a duplicate publish on retry, so consumers must be idempotent. What happens if the outbox poller crashes mid-flight — unpublished rows are retried on restart, again requiring consumer idempotency. The consistency guarantee only holds if all these cases are handled correctly, and getting it wrong is invisible until a failure in production.
