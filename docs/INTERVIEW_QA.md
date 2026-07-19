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
