import { Badge } from '../../shared/ui'
import type { DocumentStatus } from './api/knowledgeApi'

const config: Record<DocumentStatus, { variant: 'default' | 'success' | 'error' | 'warning' | 'info' | 'neutral'; label: string; pulse?: boolean }> = {
  PENDING:    { variant: 'neutral', label: 'Pending' },
  PROCESSING: { variant: 'info',    label: 'Processing', pulse: true },
  COMPLETED:  { variant: 'success', label: 'Ready' },
  FAILED:     { variant: 'error',   label: 'Failed' },
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const cfg = config[status] ?? { variant: 'neutral' as const, label: status }
  return (
    <span className={cfg.pulse ? 'animate-pulse' : undefined}>
      <Badge variant={cfg.variant} dot>{cfg.label}</Badge>
    </span>
  )
}
