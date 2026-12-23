import { format, parseISO } from 'date-fns'
import { ArrowRightLeft, MessageSquare, Plus, UserCheck } from 'lucide-react'
import { SkeletonText, StatusBadge } from '../../shared/ui'
import { useUserName } from '../auth/usersApi'
import { useTicketEvents, type TicketEvent, type TicketStatus } from './api/ticketApi'

const ICONS = {
  CREATED:             Plus,
  ESCALATED_FROM_CHAT: MessageSquare,
  ASSIGNED:            UserCheck,
  STATUS_CHANGED:      ArrowRightLeft,
}

function describe(e: TicketEvent, nameOf: (id: string) => string): React.ReactNode {
  const who = <span className="font-medium text-fg">{nameOf(e.changedBy)}</span>
  switch (e.eventType) {
    case 'CREATED':             return <>{who} created the ticket</>
    case 'ESCALATED_FROM_CHAT': return <>Escalated from an AI chat</>
    case 'ASSIGNED':            return e.changedBy === e.newValue ? <>{who} took the ticket</> : <>{who} assigned it to <span className="font-medium text-fg">{nameOf(e.newValue ?? '')}</span></>
    case 'STATUS_CHANGED':      return (
      <span className="flex flex-wrap items-center gap-1.5">
        {who} changed the status to <StatusBadge status={e.newValue as TicketStatus} />
      </span>
    )
  }
}

export function TicketTimeline({ ticketId }: { ticketId: string }) {
  const { data, isLoading, isError, refetch } = useTicketEvents(ticketId)
  const nameOf = useUserName()

  if (isLoading) return <SkeletonText lines={4} />
  if (isError) {
    return (
      <p className="text-body text-muted">
        Couldn't load the activity.{' '}
        <button onClick={() => refetch()} className="rounded font-medium text-teal hover:text-teal-light">Try again</button>
      </p>
    )
  }
  if (!data?.length) return <p className="text-body text-muted">No activity recorded yet.</p>

  return (
    <ol className="flex flex-col">
      {data.map((e, i) => {
        const Icon = ICONS[e.eventType] ?? ArrowRightLeft
        return (
          <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
            {i < data.length - 1 && (
              <span className="absolute bottom-0 left-3.5 top-7 w-px bg-hairline" aria-hidden="true" />
            )}
            <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-teal-ghost text-teal ring-1 ring-inset ring-teal/25">
              <Icon size={13} aria-hidden="true" />
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="text-body text-muted">{describe(e, nameOf)}</div>
              <time dateTime={e.occurredAt} className="font-mono text-caption text-faint">
                {format(parseISO(e.occurredAt), "MMM d 'at' HH:mm")}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
