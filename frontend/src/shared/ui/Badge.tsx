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

const variants: Record<BadgeVariant, string> = {
  default: 'bg-slate-lighter text-slate-dark',
  success: 'bg-success-light text-success-dark',
  error:   'bg-error-light   text-error-dark',
  warning: 'bg-warning-light text-warning-dark',
  info:    'bg-info-light    text-info-dark',
  neutral: 'bg-slate-lighter text-slate',
}

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-slate',
  success: 'bg-success',
  error:   'bg-error',
  warning: 'bg-amber',
  info:    'bg-teal',
  neutral: 'bg-slate-light',
}

export function Badge({ variant = 'default', children, className, dot }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-caption font-medium font-mono',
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
  OPEN:        { variant: 'neutral',  label: 'Open' },
  IN_PROGRESS: { variant: 'info',     label: 'In Progress' },
  RESOLVED:    { variant: 'success',  label: 'Resolved' },
  CLOSED:      { variant: 'default',  label: 'Closed' },
  ESCALATED:   { variant: 'warning',  label: 'Escalated' },
}

const priorityConfig: Record<Priority, { variant: BadgeVariant; label: string }> = {
  LOW:    { variant: 'neutral',  label: 'Low' },
  MEDIUM: { variant: 'info',     label: 'Medium' },
  HIGH:   { variant: 'warning',  label: 'High' },
  URGENT: { variant: 'error',    label: 'Urgent' },
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  const cfg = statusConfig[status] ?? { variant: 'neutral' as BadgeVariant, label: status }
  return <Badge variant={cfg.variant} dot>{cfg.label}</Badge>
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const cfg = priorityConfig[priority] ?? { variant: 'neutral' as BadgeVariant, label: priority }
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>
}
