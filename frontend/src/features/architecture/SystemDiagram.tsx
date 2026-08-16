// SVG system architecture diagram — all services, communication patterns, infrastructure
export function SystemDiagram() {
  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 900 540"
        className="w-full min-w-[700px]"
        role="img"
        aria-label="Tixolve system architecture diagram showing all microservices and their communication patterns"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Arrow markers */}
          <marker id="arrow-sync"  markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L8,3 z" fill="#3D6B71" />
          </marker>
          <marker id="arrow-async" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L8,3 z" fill="#C97A3F" />
          </marker>
          <marker id="arrow-client" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L8,3 z" fill="#5B6470" />
          </marker>
          {/* Glow filter for Kafka */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>

        {/* ── Background regions ─────────────────────────────────────────── */}
        {/* Client zone */}
        <rect x="10" y="10" width="140" height="520" rx="8" fill="#1E3337" opacity="0.4" />
        <text x="80" y="32" textAnchor="middle" fill="#5B6470" fontSize="10" fontFamily="IBM Plex Mono" letterSpacing="1">CLIENT</text>

        {/* Gateway zone */}
        <rect x="165" y="10" width="130" height="520" rx="8" fill="#1A2530" opacity="0.5" />
        <text x="230" y="32" textAnchor="middle" fill="#5B6470" fontSize="10" fontFamily="IBM Plex Mono" letterSpacing="1">GATEWAY</text>

        {/* Services zone */}
        <rect x="310" y="10" width="290" height="360" rx="8" fill="#161B22" opacity="0.5" />
        <text x="455" y="32" textAnchor="middle" fill="#5B6470" fontSize="10" fontFamily="IBM Plex Mono" letterSpacing="1">MICROSERVICES</text>

        {/* Infra zone */}
        <rect x="615" y="10" width="275" height="520" rx="8" fill="#1A1F2B" opacity="0.5" />
        <text x="752" y="32" textAnchor="middle" fill="#5B6470" fontSize="10" fontFamily="IBM Plex Mono" letterSpacing="1">INFRASTRUCTURE</text>

        {/* ── Client: React SPA ──────────────────────────────────────────── */}
        <ServiceBox x={20} y={50} w={120} h={80} color="#2E4B4F" label="React SPA" sublabel="Vite + TypeScript" badge="PORT 5173" />

        {/* ── Keycloak ───────────────────────────────────────────────────── */}
        <ServiceBox x={20} y={170} w={120} h={70} color="#3D444F" label="Keycloak" sublabel="IdP / OIDC" badge="PORT 8180" />

        {/* ── API Gateway ────────────────────────────────────────────────── */}
        <ServiceBox x={175} y={60} w={110} h={90} color="#2E4B4F" label="API Gateway" sublabel="Spring Cloud" badge="PORT 8080" highlight />

        {/* ── Redis ─────────────────────────────────────────────────────── */}
        <ServiceBox x={175} y={185} w={110} h={60} color="#3D444F" label="Redis" sublabel="Rate limiter" badge="6379" />

        {/* ── Microservices ─────────────────────────────────────────────── */}
        <ServiceBox x={320} y={50}  w={120} h={70} color="#2E4B4F" label="auth-service"      sublabel="User metadata"   badge="8081" />
        <ServiceBox x={460} y={50}  w={120} h={70} color="#2E4B4F" label="ticket-service"    sublabel="CRUD + Outbox"   badge="8082" />
        <ServiceBox x={320} y={155} w={120} h={70} color="#2E4B4F" label="knowledge-service" sublabel="RAG + pgvector"  badge="8083" />
        <ServiceBox x={460} y={155} w={120} h={70} color="#2E4B4F" label="chat-service"      sublabel="Spring AI + SSE" badge="8084" />
        <ServiceBox x={390} y={265} w={120} h={70} color="#3D8B5E" label="notification-svc"  sublabel="Kafka consumer"  badge="8085" />

        {/* ── Kafka bus ─────────────────────────────────────────────────── */}
        <rect x={320} y={365} width={260} height={50} rx="6" fill="#C97A3F" opacity="0.15" filter="url(#glow)" />
        <rect x={320} y={365} width={260} height={50} rx="6" fill="none" stroke="#C97A3F" strokeWidth="1.5" strokeDasharray="4 2" />
        <text x={450} y={384} textAnchor="middle" fill="#C97A3F" fontSize="11" fontFamily="IBM Plex Mono" fontWeight="600">Apache Kafka</text>
        <text x={450} y={401} textAnchor="middle" fill="#C97A3F" fontSize="9" fontFamily="IBM Plex Mono" opacity="0.8">4 topics — outbox pattern</text>

        {/* ── Infrastructure ────────────────────────────────────────────── */}
        {/* PostgreSQL */}
        <ServiceBox x={625} y={50}  w={120} h={70} color="#3D444F" label="PostgreSQL 16" sublabel="6 schemas" badge="5433" />
        {/* pgvector */}
        <ServiceBox x={760} y={50}  w={115} h={70} color="#2A6142" label="pgvector"      sublabel="HNSW index"   badge="ext" />
        {/* S3 */}
        <ServiceBox x={625} y={155} w={120} h={70} color="#3D444F" label="AWS S3"        sublabel="Doc storage"  badge="cloud" />
        {/* Ollama / Claude */}
        <ServiceBox x={760} y={155} w={115} h={70} color="#3D444F" label="Ollama / Claude" sublabel="LLM via Spring AI" badge="11434" />

        {/* ── Communication arrows ──────────────────────────────────────── */}
        {/* Browser → Gateway */}
        <Arrow x1={140} y1={90} x2={175} y2={95} type="sync" label="HTTPS" />
        {/* Browser → Keycloak PKCE */}
        <Arrow x1={80} y1={170} x2={80} y2={130} type="sync" />
        <Arrow x1={140} y1={200} x2={175} y2={210} type="sync" label="JWKS" />
        {/* Gateway → auth-service */}
        <Arrow x1={285} y1={85} x2={320} y2={85} type="sync" />
        {/* Gateway → ticket-service */}
        <Arrow x1={285} y1={100} x2={460} y2={85} type="sync" curved />
        {/* Gateway → knowledge-service */}
        <Arrow x1={285} y1={108} x2={320} y2={188} type="sync" curved />
        {/* Gateway → chat-service */}
        <Arrow x1={285} y1={115} x2={460} y2={188} type="sync" curved />
        {/* Redis → Gateway */}
        <Arrow x1={230} y1={185} x2={230} y2={150} type="sync" />
        {/* chat → knowledge (RAG) */}
        <Arrow x1={460} y1={190} x2={440} y2={190} type="sync" label="search" />
        {/* Services → Kafka */}
        <Arrow x1={380} y1={320} x2={390} y2={365} type="async" />
        <Arrow x1={520} y1={120} x2={480} y2={365} type="async" curved />
        <Arrow x1={450} y1={225} x2={450} y2={365} type="async" />
        {/* Kafka → notification */}
        <Arrow x1={450} y1={365} x2={450} y2={335} type="async" />
        {/* Services → PostgreSQL */}
        <Arrow x1={600} y1={85} x2={625} y2={85} type="sync" label="JDBC" />
        {/* knowledge → S3 */}
        <Arrow x1={440} y1={190} x2={625} y2={190} type="sync" label="SDK" />
        {/* knowledge → pgvector */}
        <Arrow x1={600} y1={80} x2={760} y2={75} type="sync" />
        {/* chat → Ollama */}
        <Arrow x1={580} y1={188} x2={760} y2={188} type="sync" label="Spring AI" />

        {/* ── Legend ────────────────────────────────────────────────────── */}
        <rect x="320" y="430" width="260" height="90" rx="6" fill="#1A1F2B" />
        <text x="450" y="450" textAnchor="middle" fill="#5B6470" fontSize="9" fontFamily="IBM Plex Mono" letterSpacing="1">LEGEND</text>
        <line x1="335" y1="465" x2="365" y2="465" stroke="#3D6B71" strokeWidth="1.5" markerEnd="url(#arrow-sync)" />
        <text x="372" y="469" fill="#8A939E" fontSize="9" fontFamily="IBM Plex Sans">Synchronous REST</text>
        <line x1="335" y1="485" x2="365" y2="485" stroke="#C97A3F" strokeWidth="1.5" strokeDasharray="4 2" markerEnd="url(#arrow-async)" />
        <text x="372" y="489" fill="#8A939E" fontSize="9" fontFamily="IBM Plex Sans">Async Kafka event</text>
        <rect x="335" y="497" width="12" height="8" rx="2" fill="#2E4B4F" opacity="0.8" />
        <text x="352" y="505" fill="#8A939E" fontSize="9" fontFamily="IBM Plex Sans">Service (Spring Boot)</text>
        <rect x="435" y="497" width="12" height="8" rx="2" fill="#3D444F" opacity="0.8" />
        <text x="452" y="505" fill="#8A939E" fontSize="9" fontFamily="IBM Plex Sans">Infrastructure</text>
      </svg>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ServiceBox({
  x, y, w, h, color, label, sublabel, badge, highlight,
}: {
  x: number; y: number; w: number; h: number
  color: string; label: string; sublabel?: string; badge?: string; highlight?: boolean
}) {
  return (
    <g>
      <rect
        x={x} y={y} width={w} height={h} rx="6"
        fill={color} opacity="0.9"
        stroke={highlight ? '#3D6B71' : '#2D3640'}
        strokeWidth={highlight ? 1.5 : 1}
      />
      {badge && (
        <rect x={x + w - 38} y={y + 6} width={32} height={14} rx="3" fill="#0D1117" opacity="0.6" />
      )}
      {badge && (
        <text x={x + w - 22} y={y + 17} textAnchor="middle" fill="#5B6470" fontSize="7.5" fontFamily="IBM Plex Mono">
          {badge}
        </text>
      )}
      <text x={x + 10} y={y + (sublabel ? 30 : 38)} fill="#F7F7F5" fontSize="11" fontFamily="IBM Plex Sans" fontWeight="600">
        {label}
      </text>
      {sublabel && (
        <text x={x + 10} y={y + 46} fill="#8A939E" fontSize="9" fontFamily="IBM Plex Mono">
          {sublabel}
        </text>
      )}
    </g>
  )
}

function Arrow({
  x1, y1, x2, y2, type, label, curved,
}: {
  x1: number; y1: number; x2: number; y2: number
  type: 'sync' | 'async' | 'client'
  label?: string
  curved?: boolean
}) {
  const color     = type === 'sync' ? '#3D6B71' : type === 'async' ? '#C97A3F' : '#5B6470'
  const dashArray = type === 'async' ? '4 2' : undefined
  const markerId  = type === 'sync' ? 'arrow-sync' : type === 'async' ? 'arrow-async' : 'arrow-client'
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2 - (curved ? 20 : 0)
  const d  = curved
    ? `M${x1},${y1} Q${mx},${my} ${x2},${y2}`
    : `M${x1},${y1} L${x2},${y2}`

  return (
    <g>
      <path
        d={d}
        stroke={color}
        strokeWidth="1.2"
        strokeDasharray={dashArray}
        markerEnd={`url(#${markerId})`}
        opacity="0.7"
      />
      {label && (
        <text
          x={(x1 + x2) / 2}
          y={(y1 + y2) / 2 - (curved ? 24 : 8)}
          textAnchor="middle"
          fill={color}
          fontSize="8"
          fontFamily="IBM Plex Mono"
          opacity="0.85"
        >
          {label}
        </text>
      )}
    </g>
  )
}
