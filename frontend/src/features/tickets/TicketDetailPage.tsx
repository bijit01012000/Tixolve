import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, ChevronDown, MessageSquare } from 'lucide-react'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import {
  Button, StatusBadge, PriorityBadge, Avatar,
  Skeleton, SkeletonText, ErrorState,
} from '../../shared/ui'
import { useTicket } from './api/ticketApi'
import { AssigneePicker } from './AssigneePicker'
import { TicketTimeline } from './TicketTimeline'
import { useUserName } from '../auth/usersApi'
import { StatusUpdateModal } from './StatusUpdateModal'
import { useAuth } from '../auth/AuthProvider'

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 py-3 border-b border-hairline last:border-0">
      <span className="w-24 flex-shrink-0 text-caption font-medium text-slate">{label}</span>
      <div className="min-w-0 flex-1 text-body text-fg">{children}</div>
    </div>
  )
}

function SkeletonDetail() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6 animate-fade-in" aria-busy="true">
      <Skeleton className="h-5 w-32 rounded" />
      <Skeleton className="h-8 w-2/3 rounded" />
      <div className="flex gap-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-full" />
      </div>
      <Skeleton className="h-32 w-full rounded" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonText key={i} lines={1} />
        ))}
      </div>
    </div>
  )
}

export function TicketDetailPage() {
  const { id }      = useParams<{ id: string }>()
  const { user, isAgent } = useAuth()
  const nameOf      = useUserName()
  const [statusModalOpen, setStatusModalOpen] = useState(false)

  const { data: ticket, isLoading, isError, refetch, error } = useTicket(id ?? '')

  if (isLoading) return <SkeletonDetail />

  if (isError) {
    const status = (error as { response?: { status: number } })?.response?.status
    if (status === 404) {
      return (
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center px-6 animate-fade-in">
          <p className="text-display text-faint font-mono">404</p>
          <p className="text-subheading text-fg">Ticket not found</p>
          <p className="text-body text-slate">This ticket may have been deleted or you don't have access.</p>
          <Link to="/tickets">
            <Button variant="secondary" size="sm">
              <ArrowLeft size={14} /> Back to tickets
            </Button>
          </Link>
        </div>
      )
    }
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
        <ErrorState message="Failed to load ticket details." onRetry={refetch} />
      </div>
    )
  }

  if (!ticket) return null

  const createdAt = parseISO(ticket.createdAt)
  const updatedAt = parseISO(ticket.updatedAt)

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 animate-fade-in">
      {/* Back link */}
      <Link
        to="/tickets"
        className="inline-flex items-center gap-1.5 text-caption text-slate hover:text-fg transition-colors mb-5 focus-visible:ring-2 focus-visible:ring-teal rounded"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        All tickets
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-4 mb-6">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-data text-slate mb-1">
            #{ticket.id.slice(0, 8).toUpperCase()}
          </p>
          <h1 className="text-display text-fg leading-snug">{ticket.subject}</h1>
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <span className="text-caption text-slate font-mono ml-1">
              Opened {formatDistanceToNow(createdAt, { addSuffix: true })}
            </span>
          </div>
        </div>

        {/* Actions */}
        {isAgent && ticket.status !== 'CLOSED' && (
          <div className="flex gap-2 flex-shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setStatusModalOpen(true)}
            >
              Update status
              <ChevronDown size={13} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      {/* Two-column layout on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">

        {/* Left: description */}
        <div className="flex flex-col gap-6">
          <div className="rounded-lg border border-hairline bg-surface p-5">
            <h2 className="text-caption font-medium text-slate uppercase tracking-wide mb-3">Description</h2>
            {ticket.description ? (
              <p className="text-body text-fg whitespace-pre-wrap leading-relaxed">{ticket.description}</p>
            ) : (
              <p className="text-body text-slate italic">No description provided.</p>
            )}
          </div>

          <div className="rounded-lg border border-hairline bg-surface p-5">
            <h2 className="mb-4 text-caption font-medium uppercase tracking-wide text-slate">Activity</h2>
            <TicketTimeline ticketId={ticket.id} />
          </div>
        </div>

        {/* Right: metadata */}
        <div className="rounded-lg border border-hairline bg-surface p-5 h-fit">
          <h2 className="text-caption font-medium text-slate uppercase tracking-wide mb-1">Details</h2>
          <MetaRow label="Status">
            <StatusBadge status={ticket.status} />
          </MetaRow>
          <MetaRow label="Priority">
            <PriorityBadge priority={ticket.priority} />
          </MetaRow>
          <MetaRow label="Created by">
            <div className="flex items-center gap-2">
              <Avatar name={ticket.creatorId === user.id ? user.name : nameOf(ticket.creatorId)} size="sm" />
              <span>{nameOf(ticket.creatorId)}</span>
            </div>
          </MetaRow>
          <MetaRow label="Assigned to">
            {isAgent && ticket.status !== 'CLOSED' ? (
              <AssigneePicker ticketId={ticket.id} assigneeId={ticket.assigneeId} />
            ) : ticket.assigneeId ? (
              <div className="flex items-center gap-2">
                <Avatar name={ticket.assigneeId === user.id ? user.name : nameOf(ticket.assigneeId)} size="sm" />
                <span>{nameOf(ticket.assigneeId)}</span>
              </div>
            ) : (
              <span className="italic text-slate">Unassigned</span>
            )}
          </MetaRow>
          <MetaRow label="Created">
            <span className="font-mono text-data">
              {format(createdAt, 'MMM d, yyyy HH:mm')}
            </span>
          </MetaRow>
          <MetaRow label="Updated">
            <span className="font-mono text-data">
              {format(updatedAt, 'MMM d, yyyy HH:mm')}
            </span>
          </MetaRow>
          {ticket.conversationId && (
            <MetaRow label="Source">
              <Link
                to={`/chat/${ticket.conversationId}`}
                className="inline-flex items-center gap-1.5 rounded font-medium text-teal hover:text-teal-light"
              >
                <MessageSquare size={14} aria-hidden="true" /> View AI chat
              </Link>
            </MetaRow>
          )}
        </div>
      </div>

      {ticket && (
        <StatusUpdateModal
          key={ticket.status} // new status, new list of options: start with a fresh selection
          open={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          ticketId={ticket.id}
          currentStatus={ticket.status}
        />
      )}
    </div>
  )
}
