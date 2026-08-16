# CLAUDE.md — AI-Powered Enterprise Knowledge & Support Platform

This file gives Claude Code the full context of this project. Read this before making architectural decisions, generating code, or suggesting alternatives to what's documented here. Do not silently deviate from decisions marked **[LOCKED]** — if you think a locked decision is wrong, say so explicitly and explain why rather than quietly building something different.

---

## 1. Project Purpose

An internal enterprise platform combining an AI knowledge assistant (RAG-based chat over uploaded company documents) with a support ticketing system. Users chat with an AI that answers from company docs with citations; when the AI can't resolve something, it escalates to a human-managed support ticket. Built as a portfolio/interview project to demonstrate production-grade microservices, event-driven design, and cloud deployment — **not** a real production SaaS. Optimize for "defensible, well-reasoned architecture I can explain in an interview" over "maximum feature count."

**Primary goal while coding:** every architectural choice should be one I can articulate the trade-offs for in a technical interview. When implementing, prefer the more "textbook correct" pattern over the shortcut, even if the shortcut is faster, unless I explicitly say otherwise for a given task.

---

## 2. Tech Stack **[LOCKED]**

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript, Vite |
| UI library | Tailwind CSS — custom design tokens, utility-first, no component library |
| Server state | TanStack React Query |
| Backend language/framework | Java 21 + Spring Boot |
| Architecture | Microservices |
| API Gateway | Spring Cloud Gateway |
| Auth | Spring Security + JWT, backed by Keycloak |
| Primary DB | PostgreSQL (database-per-service, separate schemas) |
| Vector DB | PostgreSQL + pgvector extension |
| Messaging | Apache Kafka |
| Cache | Redis |
| AI framework | Spring AI |
| LLM | Claude API (production/demo) — Ollama (local dev/testing) |
| Document storage | AWS S3 |
| Containers | Docker |
| Cloud deployment | AWS ECS Fargate |
| Frontend hosting | S3 + CloudFront |
| Managed DB (cloud) | AWS RDS PostgreSQL |
| CI/CD | GitHub Actions |
| Monitoring | Prometheus + Grafana + Loki (local/demo), CloudWatch + Actuator/Micrometer (cloud) |
| API docs | OpenAPI/Swagger |

**Do not suggest alternative frameworks/libraries unless asked.** No Angular, no Vue, no Django, no MongoDB, no RabbitMQ instead of Kafka, etc. This stack is fixed for resume/interview reasons, not just technical ones.

---

## 3. Cost Discipline **[LOCKED]**

- **Local development uses Docker Compose exclusively.** Do not generate Terraform/AWS deployment code unless explicitly asked — we're not deploying continuously.
- **Ollama for all dev/test LLM calls.** Claude API is used only for final polish and interview-day demos — never wire test suites or dev-loop code to hit the real Claude API by default. Any Spring AI `ChatModel` config should default to an Ollama profile locally, with a separate `claude` profile that's opt-in.
- **AWS is spun up only briefly, on-demand, for interview demos, then torn down.** When we do get to AWS deployment work, prefer minimal-footprint choices: containers in public subnets with tight security groups instead of NAT Gateway, self-hosted Postgres/Kafka containers on ECS instead of RDS/MSK where reasonable for a demo (note the "production would use RDS Multi-AZ / MSK" trade-off in comments, but don't build it).
- Always flag in any AWS-related suggestion if it introduces an always-on cost (NAT Gateway, RDS, MSK, ALB, etc.) so I can decide consciously.

---

## 4. Microservices **[LOCKED — boundaries and names]**

Monorepo, one directory per service:

```
knowledge-support-platform/
├── api-gateway/
├── auth-service/
├── knowledge-service/
├── chat-service/
├── ticket-service/
├── notification-service/
├── frontend/
├── observability/
├── docker-compose.yml
├── docker-compose.observability.yml
└── docs/
```

| Service | Responsibility | Owns (DB/schema) | Exposes REST? |
|---|---|---|---|
| `api-gateway` | Single entry point, JWT validation via Keycloak JWKS, routing, rate limiting, CORS | none (stateless) | Yes (routes only) |
| `auth-service` | App-specific user/tenant metadata + role mapping on top of Keycloak | `auth_db`: users, role_mappings | Yes |
| `knowledge-service` | Document upload → S3, async chunk/embed pipeline, pgvector storage, hybrid search | `knowledge_db`: documents, chunks, embeddings, ingestion_jobs | Yes |
| `chat-service` | Conversation orchestration, calls knowledge-service for RAG context, calls Spring AI/Claude, SSE streaming, escalation decision | `chat_db`: conversations, messages | Yes |
| `ticket-service` | Ticket CRUD, status workflow, assignment, SLA | `ticket_db`: tickets, ticket_events | Yes |
| `notification-service` | Kafka consumer only, no service-to-service REST calls in | `notification_db`: notifications | No REST to frontend (WebSocket/push only) |

**Rules to enforce when generating code:**
- No service reads another service's tables directly, ever. Cross-service reads go through REST calls; cross-service side effects go through Kafka events.
- `knowledge-service` and `chat-service` stay separate services — do not suggest merging them even though both are "AI stuff." (Different scaling profile: ingestion is async/batch, chat is sync/latency-sensitive — this is a deliberate, defensible boundary, not accidental complexity.)
- Do not further decompose `ticket-service` (e.g., no separate `assignment-service`) — that's over-decomposition for this domain size.

---

## 5. Data Ownership **[LOCKED]**

- Database-per-service, separate schemas, can share one RDS/Postgres instance in dev/demo to save cost — call this out as a "would be separate instances in real prod" trade-off in comments if relevant.
- Cross-service consistency uses the **outbox pattern**: each service writes its business change and the outgoing event to the same DB transaction, and a poller/CDC process publishes to Kafka. Do not implement naive dual-writes (write to DB, then separately publish to Kafka in the same request) — this is the #1 thing to get right for the "how do you avoid the dual-write problem" interview question.

---

## 6. Kafka Topics **[LOCKED — names and producers/consumers]**

| Topic | Producer | Consumer(s) | Payload (minimum fields) |
|---|---|---|---|
| `ticket.created` | ticket-service | notification-service, chat-service | ticketId, tenantId, userId, subject, priority |
| `ticket.status-changed` | ticket-service | notification-service | ticketId, oldStatus, newStatus, changedBy |
| `document.ingested` | knowledge-service | chat-service | documentId, tenantId, chunkCount |
| `chat.escalated` | chat-service | ticket-service | conversationId, userId, summary, suggestedPriority |

One consumer group per consuming service.

---

## 7. AI / RAG Pipeline **[LOCKED — flow]**

**Ingestion (knowledge-service, async):**
1. Upload PDF → S3 (raw storage) → async job triggered.
2. Extract text → chunk (~500 tokens, 50-token overlap) → embed via Spring AI `EmbeddingModel` → store in pgvector with metadata (documentId, chunkIndex, sourcePage).
3. Emit `document.ingested`.

**Retrieval + Chat (chat-service):**
1. User message → chat-service calls knowledge-service's hybrid search (vector cosine similarity + Postgres full-text keyword, merged/re-ranked).
2. Build prompt: system instructions + retrieved chunks (with citation IDs) + conversation history.
3. Call Claude via Spring AI `ChatClient`, stream tokens over SSE to frontend.
4. Escalation rule (model signal or heuristic) → publish `chat.escalated`.

**LLM provider abstraction:** always code against Spring AI's `ChatModel`/`ChatClient` interfaces, never hardcode to a specific provider SDK, so swapping Claude ↔ Ollama is a config change only.

---

## 8. Auth Flow **[LOCKED]**

1. Frontend uses Keycloak Authorization Code + PKCE flow for login.
2. Access token kept in memory on frontend (not localStorage — XSS mitigation); refresh token handled via silent refresh / httpOnly cookie.
3. `api-gateway` validates JWT signature against Keycloak JWKS (cached), extracts roles/tenant claims, forwards trusted internal headers (`X-User-Id`, `X-Tenant-Id`) downstream.
4. Downstream services trust the gateway's headers and do **not** re-validate the JWT themselves — gateway is the trust boundary. Don't add redundant JWT validation in every service.
5. Roles: `ROLE_USER`, `ROLE_AGENT`, `ROLE_ADMIN`, enforced via `@PreAuthorize`.

---

## 9. Features (MVP scope) **[LOCKED for v1 — do not silently add stretch features]**

**MVP:**
- Auth & role-based views (User / Agent / Admin)
- AI knowledge chat: ask, get cited answer, streaming, persisted conversation history
- Knowledge base management (Admin): upload PDF, view ingestion status, list/search/delete docs
- Support tickets: manual creation + AI auto-escalation, status workflow, agent assignment/filtering, ticket detail with linked chat if escalated
- In-app notifications: ticket assigned, status changed, chat escalated

**Explicitly deferred (mention as "next steps" in interviews, don't build unless asked):**
- Feedback (thumbs up/down) on AI answers
- Admin analytics dashboard
- Full multi-tenant switching UI (design supports it via `tenant_id`, but no tenant-switcher UI in v1)
- Non-PDF document ingestion
- Real email delivery (mock/log it instead of wiring SES)
- Multi-region / blue-green deploys

---

## 10. Frontend Architecture **[LOCKED]**

**Routing — real multi-page app, not tabs-in-one-page:**
```
/login
/                    → role-aware dashboard
/chat, /chat/:conversationId
/tickets, /tickets/:id
/knowledge, /knowledge/:documentId
/notifications
/settings
```

**Layout shell:** persistent left sidebar (desktop, collapsible to icons) + top bar; mobile collapses to bottom nav (max 5 icons) — never a hamburger-only mobile nav.

**Folder structure — mirrors backend service boundaries:**
```
frontend/src/
├── app/                 (shell, routing, theme provider)
├── features/
│   ├── chat/            (queries → chat-service)
│   ├── tickets/         (queries → ticket-service)
│   ├── knowledge/       (queries → knowledge-service)
│   ├── notifications/
│   └── auth/
├── shared/              (design tokens, MUI theme, reusable components)
```

**Design tokens [LOCKED]:**
- Palette: `#14181F` (ink, dark surface) · `#F7F7F5` (paper, light bg) · `#2E4B4F` (deep teal, primary accent) · `#C97A3F` (warm amber — status/priority use only, not decorative) · `#5B6470` (neutral slate)
- Type: IBM Plex Sans (UI/body), IBM Plex Mono (data — ticket IDs, timestamps, citation refs)
- Border radius: 6px consistently (not MUI's default rounded-everything look)
- Signature element: numbered inline citation chips in chat that expand to show the source snippet — this is the one element worth extra polish.
- Both light and dark themes required, driven by one shared token object (not just inverted colors — accent shifts slightly warmer in dark mode).
- Responsive breakpoints: mobile <600px (bottom nav, single column, full-screen chat/ticket-detail), tablet 600–960px (icon sidebar), desktop >960px (full sidebar).

**Do not default to MUI's stock theme (default purple/blue palette, default border radius, default Roboto-only typography) — always apply the tokens above.**

---

## 11. Observability **[LOCKED]**

- Every service: Spring Boot Actuator + Micrometer, exposes `/actuator/health` and `/actuator/prometheus`.
- Structured JSON logs (Logback JSON encoder) including `traceId`, `tenantId`, `userId` on every line.
- Local/demo stack (separate `docker-compose.observability.yml`, optional to start): Prometheus (scrapes all services) + Grafana (dashboards: request rate, p95 latency, error rate per service, JVM heap, HikariCP pool, plus a RAG-specific dashboard for ingestion queue depth/embedding latency/retrieval hit rate) + Loki + Promtail for log aggregation.
- Cloud: CloudWatch Container Insights + CloudWatch Logs; OpenTelemetry/Tempo tracing is a stretch goal, not MVP.

---

## 12. Build Order **[LOCKED sequence — follow unless I say otherwise]**

1. `auth-service` + Keycloak (Docker) + `api-gateway` routing to it, JWT flow working end-to-end.
2. `ticket-service` (plain CRUD) — first fully working service.
3. Frontend app shell + Tickets pages wired to `ticket-service` via TanStack Query — first demoable vertical slice.
4. `knowledge-service` — S3 upload, chunking, pgvector, `/search` endpoint.
5. `chat-service` — Spring AI + Claude/Ollama, RAG via knowledge-service, SSE streaming to frontend.
6. Kafka wiring — outbox pattern, all four topics, `notification-service`.
7. Full docker-compose for local end-to-end run.
8. AWS deployment (ECS Fargate, S3+CloudFront, RDS or containerized Postgres) — on-demand only, see §3.
9. Observability stack + load testing (k6) + polish.

When I ask "what's next," default to the next unfinished item in this list unless I've said otherwise.

---

## 13. Conventions

- Java: standard Spring Boot layered structure per service (`controller` / `service` / `repository` / `dto` / `entity` / `config`), constructor injection only (no field `@Autowired`), OpenAPI annotations on every controller.
- REST: plural nouns, standard verbs (`GET /tickets`, `POST /tickets`, `PATCH /tickets/{id}`), pagination via `page`/`size` query params, consistent error response shape across all services (define once, reuse).
- React: functional components + hooks only, one TanStack Query hook file per resource per feature folder, no inline fetch calls in components.
- Every new service needs: Dockerfile (multi-stage build), `/actuator/health`, OpenAPI docs, and an entry in `docker-compose.yml` before it's considered "done."

---

## 14. What to push back on

If I ask for something that contradicts a **[LOCKED]** section above, don't just comply — point out the conflict first, then proceed only after I confirm. If I ask for a shortcut that would make an interview explanation harder to defend (e.g., "just let services share one database to save time"), say so explicitly before implementing it.
