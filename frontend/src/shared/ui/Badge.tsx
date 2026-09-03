import { clsx } from 'clsx'

type BadgeVariant =
  | 'default'
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'neutral'

interface BadgeProps {
  variant?:   BadgeVariant
  children:   React.ReactNode
  className?: string
  dot?:       boolean
}

// Dark-native status pills: ghost tint + colored text + hairline ring.
// The dot carries the pure hue — the pill itself stays quiet.
const variants: Record<BadgeVariant, string> = {
  default: 'bg-slate-lighter text-muted ring-white/10',
  success: 'bg-success-light text-success ring-success/25',
  error:   'bg-error-light   text-error   ring-error/25',
  warning: 'bg-warning-light text-warning ring-warning/25',
  info:    'bg-info-light    text-info    ring-info/25',
  neutral: 'bg-slate-lighter text-muted   ring-white/10',
}

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-muted',
  success: 'bg-success',
  error:   'bg-error',
  warning: 'bg-warning',
  info:    'bg-info',
  neutral: 'bg-faint',
}

export function Badge({ variant = 'default', children, className, dot }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-caption font-medium font-mono ring-1 ring-inset',
        variants[variant],
        className,
      )}
    >
      {dot && (
        <span
          className={clsx('inline-block h-1.5 w-1.5 rounded-full flex-shrink-0', dotColors[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  )
}

// Ticket-specific status badge
type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'ESCALATED'
type Priority     = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'

const statusConfig: Record<TicketStatus, { variant: BadgeVariant; label: string }> = {
  OPEN:        { variant: 'info',    label: 'Open' },
  IN_PROGRESS: { variant: 'neutral', label: 'In Progress' },
  RESOLVED:    { variant: 'success', label: 'Resolved' },
  CLOSED:      { variant: 'default', label: 'Closed' },
  ESCALATED:   { variant: 'warning', label: 'Escalated' },
}

const priorityConfig: Record<Priority, { variant: BadgeVariant; label: string }> = {
  LOW:    { variant: 'neutral', label: 'Low' },
  MEDIUM: { variant: 'info',    label: 'Medium' },
  HIGH:   { variant: 'warning', label: 'High' },
  URGENT: { variant: 'error',   label: 'Urgent' },
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  const cfg = statusConfig[status] ?? { variant: 'neutral' as BadgeVariant, label: status }
  return <Badge variant={cfg.variant} dot>{cfg.label}</Badge>
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const cfg = priorityConfig[priority] ?? { variant: 'neutral' as BadgeVariant, label: priority }
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>
}
