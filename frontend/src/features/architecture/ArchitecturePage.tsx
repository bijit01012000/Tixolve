import { useState, useEffect } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { SystemDiagram } from './SystemDiagram'

// ── Section anchor nav ────────────────────────────────────────────────────────
const SECTIONS = [
  { id: 'diagram',      label: 'System Diagram'      },
  { id: 'stack',        label: 'Tech Stack'           },
  { id: 'algorithms',   label: 'Key Algorithms'       },
  { id: 'kafka',        label: 'Kafka Event Flows'    },
  { id: 'data-models',  label: 'Data Models'          },
  { id: 'scaling',      label: 'Scaling'              },
]

function SectionAnchorNav() {
  const [active, setActive] = useState('diagram')

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id)
        })
      },
      { threshold: 0.3, rootMargin: '-60px 0px -60% 0px' },
    )
    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])

  return (
    <nav
      aria-label="Architecture sections"
      className="hidden 2xl:flex flex-col gap-0.5 sticky top-20 w-44 flex-shrink-0"
    >
      <p className="px-3 pb-2 text-[10px] font-mono uppercase tracking-widest text-slate/60">Sections</p>
      {SECTIONS.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          className={`px-3 py-1.5 rounded text-body transition-all duration-150 text-left
            focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none
            ${active === id ? 'text-teal font-medium bg-teal/10' : 'text-slate/70 hover:text-slate'}`}
          onClick={(e) => {
            e.preventDefault()
            document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
          }}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}

// ── Accordion ─────────────────────────────────────────────────────────────────
function Accordion({ title, children, defaultOpen = false }: {
  title:       string
  children:    React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border border-white/10 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left
          text-subheading text-fg hover:bg-white/5 transition-colors duration-150
          focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none"
        aria-expanded={open}
      >
        {title}
        {open
          ? <ChevronDown size={16} className="text-teal flex-shrink-0" aria-hidden="true" />
          : <ChevronRight size={16} className="text-slate flex-shrink-0" aria-hidden="true" />
        }
      </button>
      {open && (
        <div className="px-5 pb-5 pt-1 border-t border-white/10 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  )
}

// ── Numbered flow steps ────────────────────────────────────────────────────────
function FlowStep({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-teal text-white font-mono text-caption font-medium mt-0.5">
        {n}
      </span>
      <p className="text-body text-fg/80 leading-relaxed">{text}</p>
    </div>
  )
}

// ── Tech stack card ────────────────────────────────────────────────────────────
function TechCard({ name, version, role, tradeoff }: {
  name:     string
  version?: string
  role:     string
  tradeoff: string
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4 flex flex-col gap-2 hover:bg-white/8 transition-colors">
      <div className="flex items-baseline gap-2">
        <span className="text-subheading text-fg font-semibold">{name}</span>
        {version && <span className="text-caption font-mono text-slate">{version}</span>}
      </div>
      <p className="text-body text-slate/90">{role}</p>
      <p className="text-caption text-amber/80 font-mono leading-relaxed">↳ {tradeoff}</p>
    </div>
  )
}

// ── Kafka topic row ────────────────────────────────────────────────────────────
function KafkaTopic({ topic, producer, consumers, payload }: {
  topic:     string
  producer:  string
  consumers: string[]
  payload:   string
}) {
  return (
    <div className="rounded-lg border border-amber/20 bg-amber/5 p-4 flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <code className="font-mono text-amber text-body font-medium">{topic}</code>
        <span className="text-caption text-slate">—</span>
        <span className="text-caption text-slate font-mono">producer: <span className="text-fg/70">{producer}</span></span>
      </div>
      <div className="flex gap-1 flex-wrap">
        {consumers.map((c) => (
          <span key={c} className="rounded border border-teal/30 bg-teal/10 px-2 py-0.5 text-caption font-mono text-teal">{c}</span>
        ))}
      </div>
      <p className="text-caption text-slate font-mono leading-relaxed">{payload}</p>
    </div>
  )
}

// ── Data model card ────────────────────────────────────────────────────────────
function DataModel({ service, db, tables }: {
  service: string
  db:      string
  tables:  { name: string; cols: string[] }[]
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-4 flex flex-col gap-3">
      <div>
        <p className="text-subheading text-fg">{service}</p>
        <p className="text-caption font-mono text-slate">{db}</p>
      </div>
      {tables.map((t) => (
        <div key={t.name} className="flex flex-col gap-1">
          <p className="text-caption font-mono font-medium text-teal">{t.name}</p>
          <div className="flex flex-wrap gap-1">
            {t.cols.map((c) => (
              <span key={c} className="text-[10px] font-mono text-slate/70 bg-white/5 rounded px-1.5 py-0.5">{c}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function ArchitecturePage() {
  return (
    <div className="min-h-full bg-ink text-fg">
      {/* Hero */}
      <div className="border-b border-white/10 px-6 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <span className="font-mono text-caption text-amber">ADMIN ONLY</span>
            <span className="text-slate/40">·</span>
            <span className="font-mono text-caption text-slate">ARCHITECTURE OVERVIEW</span>
          </div>
          <h1 className="text-display text-fg mb-2">System Architecture</h1>
          <p className="text-body text-slate max-w-2xl">
            Production-grade microservices platform — 6 Spring Boot services, event-driven via Apache Kafka,
            AI-powered search via pgvector + Spring AI, Keycloak PKCE authentication.
          </p>
          <div className="flex flex-wrap gap-3 mt-5">
            {['Java 21', 'Spring Boot 3', 'React + Tailwind', 'PostgreSQL + pgvector', 'Apache Kafka', 'Spring AI', 'Keycloak', 'Docker'].map((tag) => (
              <span key={tag} className="rounded border border-white/10 bg-white/5 px-3 py-1 text-caption font-mono text-slate">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Body: sidebar nav + content */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex gap-8">
        <SectionAnchorNav />

        <div className="flex-1 min-w-0 flex flex-col gap-12">

          {/* ── 1. System Diagram ──────────────────────────────────────── */}
          <section id="diagram">
            <SectionTitle n="01" title="System Architecture Diagram" />
            <div className="rounded-xl border border-white/10 bg-white/3 p-4 sm:p-6 overflow-hidden">
              <SystemDiagram />
            </div>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <InfoChip label="Services" value="6 Spring Boot microservices" />
              <InfoChip label="Comms" value="REST (sync) + Kafka (async)" />
              <InfoChip label="Auth" value="Keycloak JWKS at gateway only" />
            </div>
          </section>

          {/* ── 2. Tech Stack ──────────────────────────────────────────── */}
          <section id="stack">
            <SectionTitle n="02" title="Technology Stack" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TechCard name="Spring Boot 3" version="Java 21" role="Backend framework for all 6 microservices. Chat streaming runs on its own thread pool, so slow LLM calls never block normal requests." tradeoff="vs. Quarkus: larger ecosystem, better Spring AI integration" />
              <TechCard name="Spring Cloud Gateway" role="Reactive API gateway — JWT validation via JWKS, per-user rate limiting via Redis token bucket, CORS in one place." tradeoff="vs. NGINX: JWT validation in Java without Lua scripting" />
              <TechCard name="Keycloak 24" role="OIDC identity provider — Authorization Code + PKCE for SPA. Self-hosted to avoid SaaS cost in demo; production would use Cognito." tradeoff="vs. Auth0/Cognito: zero per-MAU cost, full control over realm" />
              <TechCard name="PostgreSQL 16 + pgvector" role="Primary DB and vector store. Hybrid search: cosine similarity (pgvector HNSW) + tsvector full-text, merged via RRF." tradeoff="vs. Pinecone/Qdrant: no extra infra at this data volume; vectors co-located with metadata" />
              <TechCard name="Apache Kafka" role="Async event bus for 4 topics. Outbox pattern on all producers — at-least-once delivery, idempotent consumers." tradeoff="vs. RabbitMQ: log retention + consumer group replay after downtime" />
              <TechCard name="Spring AI" role="LLM abstraction layer — same ChatClient code runs Ollama (dev) or Claude (demo). Config-only provider switch, zero code changes." tradeoff="vs. direct Claude SDK: programming to an interface, not an implementation" />
              <TechCard name="Redis 7" role="Token-bucket rate limiter for the api-gateway. A Lua script checks and decrements atomically, so there is no race." tradeoff="vs. in-memory: survives gateway restarts; shared across gateway replicas" />
              <TechCard name="React 19 + Tailwind" role="SPA with TanStack Query for server state — auto-caching, deduplication, background refresh. Custom design system via Tailwind tokens." tradeoff="vs. Redux for server state: React Query is purpose-built; Redux adds boilerplate with no benefit" />
            </div>
          </section>

          {/* ── 3. Key Algorithms ──────────────────────────────────────── */}
          <section id="algorithms">
            <SectionTitle n="03" title="Key Algorithms & Patterns" />
            <div className="flex flex-col gap-3">
              <Accordion title="RAG Pipeline — Retrieval-Augmented Generation" defaultOpen>
                <div className="flex flex-col gap-3 pt-2">
                  <p className="text-caption text-slate font-mono mb-2">INGESTION (knowledge-service, async)</p>
                  <FlowStep n={1} text="PDF uploaded → stored to S3 (raw archival), async ingestion job triggered via status flag" />
                  <FlowStep n={2} text="Text extracted → chunked at ~500 tokens with 50-token overlap (preserves context across chunk boundaries)" />
                  <FlowStep n={3} text="Each chunk embedded via Spring AI EmbeddingModel → stored in pgvector with metadata (documentId, chunkIndex, sourcePage)" />
                  <FlowStep n={4} text="document.ingested event published via outbox → chat-service consumes it (hook for a future retrieval cache)" />
                  <p className="text-caption text-slate font-mono mb-2 mt-4">RETRIEVAL + CHAT (chat-service, per request)</p>
                  <FlowStep n={5} text="User message → hybrid search call to knowledge-service (vector similarity + full-text keyword)" />
                  <FlowStep n={6} text="Prompt assembled: [system instructions] + [retrieved chunks with citation IDs] + [conversation history] + [user message]" />
                  <FlowStep n={7} text="Spring AI ChatClient.stream() → tokens streamed over SSE to browser in real time" />
                  <FlowStep n={8} text="If the documents do not contain the answer, the model says so → chat.escalated via the outbox → ticket created and linked back" />
                </div>
              </Accordion>

              <Accordion title="Hybrid Search + Reciprocal Rank Fusion (RRF)">
                <div className="flex flex-col gap-3 pt-2">
                  <FlowStep n={1} text="Vector search: SELECT ... ORDER BY embedding <=> query_vector LIMIT 20 — semantic similarity, handles paraphrasing" />
                  <FlowStep n={2} text="Full-text search: SELECT ... WHERE tsv @@ plainto_tsquery(...) ORDER BY ts_rank — exact keyword matching, handles ticket IDs, product names, version numbers" />
                  <FlowStep n={3} text="RRF merge: combined_score = Σ (1 / (rank + k)) across both ranked lists. k=60 dampens high-rank dominance." />
                  <FlowStep n={4} text="Re-sort by RRF score, return top-K chunks. Documents appearing high in either list score strongly." />
                  <div className="mt-3 rounded bg-white/5 border border-white/10 p-3 font-mono text-caption text-teal">
                    <p className="text-slate mb-1"># Why hybrid over pure vector?</p>
                    <p>Query: "show me ticket TKT-0042"</p>
                    <p className="text-slate mt-1">vector  → finds semantically similar tickets (misses exact ID)</p>
                    <p className="text-amber">keyword → matches "TKT-0042" exactly</p>
                    <p className="text-success mt-1">hybrid  → top result is TKT-0042 ✓</p>
                  </div>
                </div>
              </Accordion>

              <Accordion title="Outbox Pattern — Solving the Dual-Write Problem">
                <div className="flex flex-col gap-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div className="rounded border border-error/20 bg-error/5 p-3">
                      <p className="text-caption font-mono text-error mb-2">✗ NAIVE DUAL-WRITE</p>
                      <div className="font-mono text-caption text-slate/80 flex flex-col gap-1">
                        <p>1. ticketRepo.save(ticket)  <span className="text-success">✓</span></p>
                        <p>2. kafkaTemplate.send(...)  <span className="text-error">✗ CRASH</span></p>
                        <p className="text-error mt-1">Event lost — DB changed, Kafka never notified</p>
                      </div>
                    </div>
                    <div className="rounded border border-success/20 bg-success/5 p-3">
                      <p className="text-caption font-mono text-success mb-2">✓ OUTBOX PATTERN</p>
                      <div className="font-mono text-caption text-slate/80 flex flex-col gap-1">
                        <p>1. @Transactional {'{'}           </p>
                        <p className="pl-3">ticketRepo.save(ticket)</p>
                        <p className="pl-3">outboxRepo.save(event)</p>
                        <p>{'}'} — atomic commit</p>
                        <p className="text-success mt-1">2. Poller → Kafka (separate concern)</p>
                      </div>
                    </div>
                  </div>
                  <FlowStep n={1} text="Business entity + outbox row written in one @Transactional block — either both commit or both roll back" />
                  <FlowStep n={2} text="@Scheduled poller (5s) reads outbox_events WHERE published = FALSE ORDER BY created_at — partial index keeps this fast" />
                  <FlowStep n={3} text="kafkaTemplate.send() → wait for the broker ack, then markPublished() — at-least-once delivery guaranteed" />
                  <FlowStep n={4} text="Consumers are idempotent: notifications insert the event ID with ON CONFLICT DO NOTHING; escalations allow one ticket per conversation" />
                </div>
              </Accordion>

              <Accordion title="JWT Gateway Trust Boundary">
                <div className="flex flex-col gap-3 pt-2">
                  <FlowStep n={1} text="Browser sends Bearer token on every request to api-gateway:8080" />
                  <FlowStep n={2} text="Gateway fetches Keycloak's JWKS once, caches public keys. Validates JWT signature, expiry, issuer — one JWKS call for N services" />
                  <FlowStep n={3} text="Extracts userId, tenantId, role claims → injects as X-User-Id, X-Tenant-Id, X-User-Role trusted headers" />
                  <FlowStep n={4} text="Downstream services read GatewayAuthenticationFilter: trusts these headers, sets Spring SecurityContext. No JWT re-validation." />
                  <FlowStep n={5} text="@PreAuthorize('hasRole(ADMIN)') works normally in each service — SecurityContext is populated from headers, not JWT" />
                  <div className="mt-3 rounded bg-white/5 border border-white/10 p-3 font-mono text-caption text-slate">
                    <p className="text-amber">Why: the gateway is the trust boundary. Downstream services trust it the same way an app server trusts its load balancer's X-Forwarded-For. Validating JWT in every service is N redundant JWKS calls per request for zero security benefit — the attacker still has to get past the gateway first.</p>
                  </div>
                </div>
              </Accordion>

              <Accordion title="PKCE Authorization Code Flow">
                <div className="flex flex-col gap-3 pt-2">
                  <FlowStep n={1} text="Frontend generates a random code_verifier + code_challenge = BASE64URL(SHA256(verifier))" />
                  <FlowStep n={2} text="Redirects to Keycloak with code_challenge. User authenticates, Keycloak returns auth code." />
                  <FlowStep n={3} text="Frontend exchanges code + code_verifier for tokens. Keycloak hashes verifier and checks it matches the challenge." />
                  <FlowStep n={4} text="Access token stored in JS memory (never localStorage), so a stored-XSS payload cannot read it from disk. A page reload signs in silently through the Keycloak session cookie." />
                  <FlowStep n={5} text="Silent refresh: keycloak.updateToken(30) called before each request if token expires in < 30s." />
                  <div className="mt-3 rounded bg-white/5 border border-white/10 p-3 font-mono text-caption text-slate">
                    <p className="text-amber">Why PKCE: an intercepted auth code is useless without the code_verifier, which was never transmitted. SPAs can't keep a client_secret — it would be visible in the bundle.</p>
                  </div>
                </div>
              </Accordion>
            </div>
          </section>

          {/* ── 4. Kafka Event Flows ───────────────────────────────────── */}
          <section id="kafka">
            <SectionTitle n="04" title="Kafka Event Flows" />
            <p className="text-body text-slate mb-4">Four topics, all produced via the outbox pattern. One consumer group per consuming service.</p>
            <div className="flex flex-col gap-3">
              <KafkaTopic
                topic="ticket.created"
                producer="ticket-service"
                consumers={['notification-service', 'chat-service']}
                payload="{ ticketId, tenantId, userId, subject, priority }"
              />
              <KafkaTopic
                topic="ticket.status-changed"
                producer="ticket-service"
                consumers={['notification-service']}
                payload="{ ticketId, oldStatus, newStatus, changedBy }"
              />
              <KafkaTopic
                topic="document.ingested"
                producer="knowledge-service"
                consumers={['chat-service']}
                payload="{ documentId, tenantId, chunkCount }"
              />
              <KafkaTopic
                topic="chat.escalated"
                producer="chat-service"
                consumers={['ticket-service']}
                payload="{ conversationId, userId, summary, suggestedPriority }"
              />
            </div>
          </section>

          {/* ── 5. Data Models ─────────────────────────────────────────── */}
          <section id="data-models">
            <SectionTitle n="05" title="Data Models" />
            <p className="text-body text-slate mb-4">Database-per-service. No cross-service foreign keys — IDs are loose references, resolved via REST call if the full object is needed.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <DataModel
                service="auth-service"
                db="auth_db"
                tables={[
                  { name: 'users',        cols: ['id (UUID)', 'keycloak_id', 'email', 'display_name', 'tenant_id', 'is_active', 'version (optimistic lock)'] },
                  { name: 'role_mappings', cols: ['user_id', 'role', 'granted_by', 'granted_at'] },
                ]}
              />
              <DataModel
                service="ticket-service"
                db="ticket_db"
                tables={[
                  { name: 'tickets',       cols: ['id (UUID)', 'subject', 'description', 'status (VARCHAR+CHECK)', 'priority', 'creator_id', 'assignee_id', 'tenant_id', 'conversation_id', 'version'] },
                  { name: 'outbox_events', cols: ['id', 'aggregate_id', 'event_type', 'payload (JSON)', 'published', 'published_at'] },
                  { name: 'ticket_events', cols: ['id', 'ticket_id (FK)', 'event_type', 'old_value', 'new_value', 'occurred_at'] },
                ]}
              />
              <DataModel
                service="knowledge-service"
                db="knowledge_db"
                tables={[
                  { name: 'documents',      cols: ['id', 'tenant_id', 'filename', 's3_key', 'status', 'chunk_count'] },
                  { name: 'document_chunks',         cols: ['id', 'document_id (FK)', 'chunk_index', 'content', 'source_page'] },
                  { name: 'chunk_embeddings',     cols: ['chunk_id (FK)', 'embedding (vector(768))', 'model'] },
                  { name: 'ingestion_jobs', cols: ['id', 'document_id', 'status', 'error_message', 'started_at'] },
                ]}
              />
              <DataModel
                service="chat-service"
                db="chat_db"
                tables={[
                  { name: 'conversations', cols: ['id', 'user_id', 'tenant_id', 'title', 'status', 'escalated_ticket_id'] },
                  { name: 'messages',      cols: ['id', 'conversation_id (FK)', 'role (USER|ASSISTANT)', 'content', 'source_chunks (JSONB)', 'created_at'] },
                ]}
              />
            </div>
          </section>

          {/* ── 6. Scaling ─────────────────────────────────────────────── */}
          <section id="scaling">
            <SectionTitle n="06" title="Scaling Considerations" />
            <div className="rounded-lg border border-white/10 overflow-hidden">
              <table className="w-full text-body" aria-label="Scaling considerations per service">
                <thead>
                  <tr className="border-b border-white/10 bg-white/5">
                    <th className="px-4 py-3 text-left text-caption font-medium text-slate">Service</th>
                    <th className="px-4 py-3 text-left text-caption font-medium text-slate">Scales by</th>
                    <th className="px-4 py-3 text-left text-caption font-medium text-slate hidden sm:table-cell">Production upgrade path</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[
                    ['api-gateway',       'Horizontal — stateless; Redis shared across replicas',                        'L7 load balancer in front; increase Redis connection pool'],
                    ['auth-service',      'Horizontal — stateless after JWT delegation',                                  'Read replica for user lookups'],
                    ['ticket-service',    'Horizontal — stateless REST',                                                  'Separate outbox poller process; partitioned Kafka topics'],
                    ['chat-service',      'Horizontal with sticky sessions for SSE connections',                          'Redis pub/sub for SSE fanout across replicas; LLM connection pooling'],
                    ['knowledge-service', 'Horizontal for ingestion; read replicas for search',                           'Dedicated vector DB (Qdrant/Pinecone) at 10M+ vectors; GPU embedding nodes'],
                    ['notification-svc',  'Horizontal — multiple instances auto-distribute Kafka partitions',             'WebSocket gateway cluster; push notification service (FCM/APNs)'],
                  ].map(([service, scales, upgrade]) => (
                    <tr key={service} className="hover:bg-white/3 transition-colors">
                      <td className="px-4 py-3 font-mono text-teal text-caption">{service}</td>
                      <td className="px-4 py-3 text-slate/80 text-caption">{scales}</td>
                      <td className="px-4 py-3 text-slate/60 text-caption hidden sm:table-cell">{upgrade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 rounded-lg border border-amber/20 bg-amber/5 px-5 py-4">
              <p className="text-caption font-mono text-amber mb-1">DEV vs. PRODUCTION TRADE-OFFS (intentional)</p>
              <ul className="flex flex-col gap-1.5 text-caption text-slate/80 list-none">
                {[
                  'One Postgres container with a separate database per service → production would use separate RDS instances',
                  'Self-hosted Kafka → production would use MSK (managed, multi-AZ)',
                  'Single Keycloak container → production would be clustered Keycloak behind ALB',
                  'Outbox poller is polling-based → production would use Debezium CDC for lower latency',
                ].map((t) => <li key={t}>↳ {t}</li>)}
              </ul>
            </div>
          </section>

        </div>
      </div>
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function SectionTitle({ n, title }: { n: string; title: string }) {
  return (
    <div className="flex items-baseline gap-3 mb-5">
      <span className="font-mono text-caption text-teal">{n}</span>
      <h2 className="text-heading text-fg">{title}</h2>
    </div>
  )
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-white/10 bg-white/5 px-3 py-2.5 flex flex-col gap-0.5">
      <p className="text-[10px] font-mono uppercase tracking-widest text-slate/60">{label}</p>
      <p className="text-caption font-mono text-fg/80">{value}</p>
    </div>
  )
}
