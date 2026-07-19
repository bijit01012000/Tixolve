# Trade-offs & Design Decisions

## Decision Table

| Decision | Choice Made | Alternative | Why This Choice | Production Difference |
|---|---|---|---|---|
| Architecture | Microservices | Modular Monolith | Demonstrates distributed patterns; defensible interview project | Real small team: modular monolith first, extract when pain points emerge |
| Vector DB | pgvector (Postgres) | Pinecone, Qdrant, Weaviate | No extra infrastructure; vectors co-located with metadata | Dedicated vector DB at >10M vectors for better ANN performance |
| Outbox publisher | Polling scheduler (100ms) | Debezium CDC | Simpler, no extra container | Debezium in production: reads Postgres WAL directly, near-real-time, lower overhead |
| LLM integration | Spring AI abstraction | Direct Anthropic SDK | Swap providers with config change — zero code change | Same — provider abstraction is production-grade practice |
| LLM local dev | Ollama | Claude API | Zero cost, offline dev, no surprise API bills | Same — Ollama for dev/test is standard in real teams |
| Token storage | Memory + httpOnly cookie | localStorage | XSS mitigation — localStorage readable by any injected JS | Same — this is the correct production pattern |
| Auth provider | Self-hosted Keycloak | Auth0, AWS Cognito | No external SaaS dependency; demonstrates OAuth2/OIDC internals | Managed service (Auth0/Cognito) for real product — reduces ops burden |
| Kafka vs REST for events | Kafka | Synchronous REST | Temporal decoupling, fan-out, durability, no blocking | Same at scale; consider Postgres LISTEN/NOTIFY for very simple event needs |
| Chunking strategy | Fixed-size (500 tokens, 50 overlap) | Semantic/paragraph chunking | Simpler to implement, predictable sizes | Semantic chunking in production: better coherence, fewer split-sentence boundaries |
| Dev database | Shared Postgres instance, separate schemas | Separate instances | Cost — single container for demo | Separate RDS instances in production for true isolation, separate credentials |
| Multi-tenancy | Logical (row-level tenant_id) | Physical (separate schemas/DBs) | Cost; simpler for demo scale | Physical isolation for sensitive regulated data (healthcare, finance) |
| SSE vs WebSocket (chat) | SSE | WebSocket | Chat is unidirectional (server → client); SSE is simpler | Same for unidirectional streams; WebSocket if bidirectional real-time is needed |
| Kafka delivery | At-least-once + idempotency keys | Kafka transactions (exactly-once) | Simpler; idempotency keys are sufficient for this use case | Kafka transactions for strict exactly-once without idempotency overhead |
| Exactly-once semantics | Idempotency key table per consumer | Kafka Streams EOS | Understandable, debuggable, no Kafka Streams dependency | Kafka transactions if high throughput makes idempotency table a bottleneck |
| Monorepo vs polyrepo | Monorepo | Polyrepo per service | Easier demo setup, atomic commits, shared tooling | Polyrepo for real org with separate teams per service |
| Docker vs Kubernetes | Docker Compose | Kubernetes (k3s/EKS) | Sufficient for local dev and demo; K8s adds complexity without benefit at this scale | Kubernetes for production: service mesh, autoscaling, rolling deploys |
| Frontend routing | React Router SPA | Next.js SSR | No SEO requirement for internal app; SPA is simpler | Next.js for public-facing apps needing SEO; SPA is correct for internal tools |

---

## What I Would Do Differently at Real Production Scale

### Data & Storage

- **pgvector → Qdrant or Pinecone:** At >10M vectors, purpose-built vector DBs significantly outperform pgvector on ANN search latency and index rebuild time.
- **Fixed chunking → Semantic chunking:** Split on paragraph/section boundaries, not token count. Produces coherent chunks that carry complete thoughts. More complex to implement but meaningfully better retrieval quality.
- **Row-level tenant_id → Postgres Row-Level Security (RLS):** Enforce tenant isolation at the database level, not just application level. Eliminates the risk of a forgotten WHERE clause exposing cross-tenant data.

### Reliability & Consistency

- **Polling outbox → Debezium CDC:** Near-real-time event publishing by reading Postgres WAL directly. No polling overhead. More operationally complex but correct for high-throughput production.
- **At-least-once → Kafka transactions:** True exactly-once semantics without maintaining an idempotency key table. Better for high-throughput consumers where the idempotency table becomes a bottleneck.
- **Single LLM provider → Multi-model fallback chain:** If Claude API is unavailable, fall back to GPT-4, then local Ollama. Critical for production SLA guarantees.

### Auth & Security

- **Self-hosted Keycloak → Cognito or Auth0:** Managed IdP eliminates operational burden of running, patching, scaling Keycloak. Security patches are applied automatically. Worth the cost for a real product.
- **Logical tenant isolation → Physical isolation for sensitive tenants:** High-value regulated tenants (HIPAA, financial) get separate schemas with RLS or separate DB instances. Lower-value tenants share logical isolation.

### Observability

- **Logs + Metrics → Add distributed tracing:** OpenTelemetry traces across all service hops. The missing pillar for diagnosing latency in the multi-service chat pipeline (which hop is slow?).
- **Fixed N context turns → Summarization:** Long conversations need LLM-based summarization of older history, not truncation. Truncation loses important context; summarization preserves the gist at a fraction of the token cost.

### Infrastructure

- **ECS Fargate → EKS (Kubernetes):** Mature ecosystem, service mesh (Istio), pod autoscaling, better operational tooling at scale.
- **Single-region → Multi-region:** Active-active or active-passive replication for disaster recovery. Requires careful thinking about cross-region Kafka replication and eventual consistency.

---

## Decisions I Can Defend Under Pressure

**"Why not just use a monolith and avoid all this complexity?"**

For a portfolio project, yes — a monolith would deliver faster. But this project's goal is to demonstrate I can reason about distributed systems, explain trade-offs, and implement patterns (outbox, event-driven, database-per-service) that matter at scale. The complexity is the point. In a real small team product, I'd start with a modular monolith and extract services when scaling pain made it necessary.

**"Why Kafka for internal service events? Couldn't you just use REST calls?"**

For ticket.created → notification: yes, I could call notification-service's REST API directly from ticket-service. But then ticket-service knows notification-service exists — tight coupling. If I add analytics-service later, I modify ticket-service. With Kafka, ticket-service publishes to a topic and never changes when consumers are added or removed. The temporal decoupling is also real: if notification-service is restarting during a deployment, the event waits in Kafka rather than being dropped.

**"The outbox pattern adds complexity — why not just use a transaction + Kafka in the same Spring @Transactional?"**

Spring's `@Transactional` doesn't span heterogeneous resources (DB + Kafka) without XA transactions (two-phase commit). XA is slow, complex, and rarely available in cloud-managed Kafka. Even with Kafka's transactional producer, if the JVM crashes after the DB commits but before the Kafka commit is flushed, you have inconsistency. The outbox pattern solves this with local DB atomicity only — the most reliable primitive available.
