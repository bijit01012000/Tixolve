// System diagram. Data stores are named inside the service that owns them, so
// no line has to cross the diagram. Colours match tailwind.config.js.
const TEAL  = '#4CA5B0'
const AMBER = '#E09656'

const SERVICES = [
  { name: 'auth-service',         role: 'User profiles, roles',     owns: 'auth_db',                 produces: false, consumes: false },
  { name: 'ticket-service',       role: 'Workflow, audit trail',    owns: 'ticket_db',               produces: true,  consumes: true  },
  { name: 'knowledge-service',    role: 'Ingestion, hybrid search', owns: 'knowledge_db, pgvector',  produces: true,  consumes: false },
  { name: 'chat-service',         role: 'RAG, SSE streaming',       owns: 'chat_db',                 produces: true,  consumes: true  },
  { name: 'notification-service', role: 'Live alerts (WebSocket)',  owns: 'notification_db',         produces: false, consumes: true  },
]
const TOPICS = ['ticket.created', 'ticket.status-changed', 'document.ingested', 'chat.escalated']

const W = 164, GAP = 20, LEFT = 30
const boxX = (i: number) => LEFT + i * (W + GAP)
const midX = (i: number) => boxX(i) + W / 2
const RIGHT = boxX(4) + W

export function SystemDiagram() {
  return (
    <div className="w-full overflow-x-auto" tabIndex={0} role="group" aria-label="System diagram, scrollable">
      <svg viewBox="0 0 960 560" className="w-full min-w-[780px]" role="img" aria-labelledby="diagram-title diagram-desc" fontFamily="IBM Plex Sans">
        <title id="diagram-title">Tixolve system architecture</title>
        <desc id="diagram-desc">
          The browser signs in with Keycloak and sends every request to the API gateway, which checks the token and
          routes to five services. The services exchange events through Kafka using the outbox pattern.
        </desc>
        <defs>
          {[['teal', TEAL], ['amber', AMBER]].map(([id, color]) => (
            <marker key={id} id={`tip-${id}`} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill={color} />
            </marker>
          ))}
        </defs>

        {/* Edge: browser, identity provider, gateway */}
        <Box x={380} y={14}  w={200} title="React app"   sub="Browser" />
        <Box x={724} y={14}  w={200} title="Keycloak"    sub="Identity provider, OIDC" quiet />
        <Box x={380} y={118} w={200} title="API gateway" sub="JWT check, routing, CORS" strong />
        <Box x={36}  y={118} w={200} title="Redis"       sub="Token-bucket rate limits" quiet />

        <Line d="M580,40 H724" label="Sign in (PKCE)" lx={652} ly={32} both />
        <Line d="M480,68 V118" label="HTTPS, WebSocket" lx={490} ly={97} anchor="start" />
        <Line d="M824,68 V145 H580" label="Public keys (JWKS)" lx={702} ly={137} />
        <Line d="M380,145 H236" label="Check limit" lx={308} ly={137} />

        {/* Gateway to services */}
        <path d={`M480,172 V204 M${midX(0)},204 H${midX(4)}`} stroke={TEAL} strokeWidth="1.5" fill="none" />
        {SERVICES.map((s, i) => <Line key={s.name} d={`M${midX(i)},204 V236`} />)}
        <text x={490} y={196} fill="#9AA3AF" fontSize="11.5">Trusted headers: user, tenant, role</text>

        {SERVICES.map((s, i) => (
          <g key={s.name}>
            <rect x={boxX(i)} y={236} width={W} height={92} rx="8" fill="#1A2F33" stroke={TEAL} strokeOpacity="0.45" />
            <text x={boxX(i) + 12} y={260} fill="#E9EBEE" fontSize="13.5" fontWeight="600">{s.name}</text>
            <text x={boxX(i) + 12} y={280} fill="#9AA3AF" fontSize="11.5">{s.role}</text>
            <text x={boxX(i) + 12} y={313} fill="#7BC7D2" fontSize="11" fontFamily="IBM Plex Mono">{s.owns}</text>
            <line x1={boxX(i) + 12} x2={boxX(i) + W - 12} y1={294} y2={294} stroke="#fff" strokeOpacity="0.1" />
          </g>
        ))}
        {/* chat-service asks knowledge-service for context */}
        <Line d={`M${boxX(3)},270 H${boxX(2) + W}`} />

        {/* Kafka */}
        {SERVICES.map((s, i) => (
          <g key={s.name}>
            {s.produces && <Line amber d={`M${midX(i) - (s.consumes ? 14 : 0)},328 V376`} />}
            {s.consumes && <Line amber d={`M${midX(i) + (s.produces ? 14 : 0)},376 V328`} />}
          </g>
        ))}
        <rect x={LEFT} y={376} width={RIGHT - LEFT} height={74} rx="8" fill={AMBER} fillOpacity="0.08" stroke={AMBER} strokeOpacity="0.6" />
        <text x={LEFT + 16} y={400} fill={AMBER} fontSize="13.5" fontWeight="600">Apache Kafka</text>
        <text x={RIGHT - 16} y={400} fill="#9AA3AF" fontSize="11.5" textAnchor="end">Published through a transactional outbox</text>
        {TOPICS.map((t, i) => (
          <text key={t} x={LEFT + 16 + i * 222} y={432} fill="#F0B077" fontSize="12" fontFamily="IBM Plex Mono">{t}</text>
        ))}

        {/* Used by knowledge-service and chat-service */}
        <Box x={30}  y={482} w={290} title="Amazon S3 API"  sub="Original PDFs (knowledge-service)" quiet />
        <Box x={341} y={482} w={278} title="Ollama"         sub="Embeddings (knowledge-service)" quiet />
        <Box x={640} y={482} w={290} title="Claude"         sub="Answers, via Spring AI (chat-service)" quiet />
      </svg>

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-caption text-muted">
        <li className="flex items-center gap-2"><span className="h-0.5 w-6 bg-teal" aria-hidden="true" /> Synchronous request</li>
        <li className="flex items-center gap-2"><span className="w-6 border-t-2 border-dashed border-amber" aria-hidden="true" /> Asynchronous event</li>
        <li>The short arrow from chat-service to knowledge-service is the search for relevant passages.</li>
      </ul>
    </div>
  )
}

function Box({ x, y, w, title, sub, quiet, strong }: {
  x: number; y: number; w: number; title: string; sub: string; quiet?: boolean; strong?: boolean
}) {
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={54} rx="8"
        fill={quiet ? '#1A2029' : strong ? '#2E4B4F' : '#1A2F33'}
        stroke={quiet ? '#fff' : TEAL} strokeOpacity={quiet ? 0.14 : strong ? 1 : 0.45}
      />
      <text x={x + 14} y={y + 23} fill="#E9EBEE" fontSize="13.5" fontWeight="600">{title}</text>
      <text x={x + 14} y={y + 41} fill="#9AA3AF" fontSize="11.5">{sub}</text>
    </g>
  )
}

function Line({ d, label, lx, ly, anchor = 'middle', amber, both }: {
  d: string; label?: string; lx?: number; ly?: number; anchor?: 'start' | 'middle'; amber?: boolean; both?: boolean
}) {
  const tip = `url(#tip-${amber ? 'amber' : 'teal'})`
  return (
    <g>
      <path
        d={d} fill="none" stroke={amber ? AMBER : TEAL} strokeWidth="1.5"
        strokeDasharray={amber ? '5 3' : undefined} markerEnd={tip} markerStart={both ? tip : undefined}
      />
      {label && <text x={lx} y={ly} textAnchor={anchor} fill="#9AA3AF" fontSize="11.5">{label}</text>}
    </g>
  )
}
