# Build Log

> Update after each phase completes. Record what was built, decisions made during implementation, and any deviations from the plan with reasons.

---

## Phase 1 — Auth Service + API Gateway

**Goal:** Keycloak running in Docker, auth-service storing app-level user/tenant metadata, api-gateway validating JWTs and routing.

**Status:** Not started

**What was built:**
- [ ] Keycloak Docker container + realm config
- [ ] auth-service: users + role_mappings tables, REST endpoints
- [ ] api-gateway: JWT validation filter, JWKS cache config, routing rules, rate limiting

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 2 — Ticket Service (Plain CRUD)

**Goal:** First fully working service — tickets, status workflow, outbox pattern.

**Status:** Not started

**What was built:**
- [ ] tickets + ticket_events tables
- [ ] REST CRUD endpoints
- [ ] Status state machine (validated transitions)
- [ ] outbox_events table + scheduler publisher
- [ ] Publishes ticket.created and ticket.status-changed

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 3 — Frontend Shell + Tickets Pages

**Goal:** React app shell, custom MUI theme, TanStack Query wired to ticket-service. First demoable vertical slice.

**Status:** Not started

**What was built:**
- [ ] Vite + React + TypeScript project scaffold
- [ ] MUI custom theme (design tokens applied)
- [ ] App shell: persistent sidebar, top bar, bottom nav (mobile)
- [ ] Route structure (/login, /, /tickets, /tickets/:id)
- [ ] Keycloak PKCE login flow
- [ ] Token storage: memory (access) + httpOnly cookie (refresh)
- [ ] TanStack Query hooks for ticket CRUD
- [ ] Tickets list + detail pages

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 4 — Knowledge Service

**Goal:** S3 upload, async chunking pipeline, pgvector storage, hybrid search endpoint.

**Status:** Not started

**What was built:**
- [ ] S3 upload endpoint, returns presigned URL or job ID
- [ ] Async ingestion job: text extraction → chunking → embedding → pgvector
- [ ] documents, chunks, embeddings, ingestion_jobs tables
- [ ] /search endpoint: hybrid vector + full-text, RRF merge
- [ ] HNSW index on embedding column
- [ ] Emits document.ingested via outbox

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 5 — Chat Service

**Goal:** Spring AI + Claude/Ollama, RAG retrieval, SSE streaming, escalation logic.

**Status:** Not started

**What was built:**
- [ ] conversations + messages tables
- [ ] POST /conversations/{id}/messages endpoint
- [ ] Calls knowledge-service /search for RAG context
- [ ] Prompt construction (system + context + history + user message)
- [ ] Spring AI ChatClient call, SSE token streaming
- [ ] Escalation logic (similarity threshold + model signal)
- [ ] Emits chat.escalated via outbox
- [ ] Ollama profile (local dev) + Claude profile (demo)

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 6 — Kafka Wiring + Notification Service

**Goal:** All four topics live, outbox pattern on all producing services, notification-service consuming.

**Status:** Not started

**What was built:**
- [ ] Kafka + Zookeeper in docker-compose
- [ ] All four topics created: ticket.created, ticket.status-changed, document.ingested, chat.escalated
- [ ] Outbox publishers verified on: ticket-service, knowledge-service, chat-service
- [ ] notification-service: Kafka consumers, notifications table, WebSocket push

**Decisions made during implementation:**
_(fill in when done)_

**Deviations from plan:**
_(fill in if any)_

---

## Phase 7 — Full Docker Compose

**Goal:** Single `docker-compose up` starts everything locally end-to-end.

**Status:** Not started

**What was built:**
- [ ] All services in docker-compose.yml with health checks
- [ ] docker-compose.observability.yml (Prometheus, Grafana, Loki, Promtail)
- [ ] Multi-stage Dockerfiles for all Java services
- [ ] Frontend Docker build + nginx serve

**Decisions made during implementation:**
_(fill in when done)_

---

## Phase 8 — AWS Deployment

**Goal:** ECS Fargate deployment — on-demand for interviews only, torn down after.

**Status:** Deferred

**Notes:** Spin up only for interview demos. Prefer minimal-footprint (public subnet, tight security groups, containerized Postgres/Kafka rather than RDS/MSK). Always note always-on cost items before creating them.

---

## Phase 9 — Observability + Load Testing

**Goal:** Prometheus + Grafana + Loki working, k6 load test, RAG-specific dashboards.

**Status:** Not started

**What was built:**
- [ ] Prometheus scrape config for all services
- [ ] Grafana dashboards: request rate, p95 latency, error rate, JVM heap, HikariCP
- [ ] RAG dashboard: ingestion queue depth, embedding latency, retrieval hit rate, escalation rate
- [ ] Loki + Promtail: structured log aggregation
- [ ] k6 load test script
