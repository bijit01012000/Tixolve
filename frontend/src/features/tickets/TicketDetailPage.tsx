import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, UserCircle, Clock, Tag, ChevronDown } from 'lucide-react'
import { format, parseISO, formatDistanceToNow } from 'date-fns'
import {
  Button, StatusBadge, PriorityBadge, Avatar,
  Skeleton, SkeletonText, ErrorState,
} from '../../shared/ui'
import { useTicket } from './api/ticketApi'
import { StatusUpdateModal } from './StatusUpdateModal'
import { useAuth } from '../auth/AuthProvider'

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 py-3 border-b border-slate-lighter last:border-0">
      <span className="w-28 flex-shrink-0 text-caption font-medium text-slate">{label}</span>
      <span className="text-body text-ink">{children}</span>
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
  const { isAgent } = useAuth()
  const [statusModalOpen, setStatusModalOpen] = useState(false)

  const { data: ticket, isLoading, isError, refetch, error } = useTicket(id ?? '')

  if (isLoading) return <SkeletonDetail />

  if (isError) {
    const status = (error as { response?: { status: number } })?.response?.status
    if (status === 404) {
      return (
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center px-6 animate-fade-in">
          <p className="text-display text-slate-lighter font-mono">404</p>
          <p className="text-subheading text-ink">Ticket not found</p>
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
        className="inline-flex items-center gap-1.5 text-caption text-slate hover:text-ink transition-colors mb-5 focus-visible:ring-2 focus-visible:ring-teal rounded"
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
          <h1 className="text-display text-ink leading-snug">{ticket.subject}</h1>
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
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_280px] gap-6">

        {/* Left: description */}
        <div className="flex flex-col gap-6">
          <div className="rounded-lg border border-slate-lighter bg-white p-5">
            <h2 className="text-caption font-medium text-slate uppercase tracking-wide mb-3">Description</h2>
            {ticket.description ? (
              <p className="text-body text-ink whitespace-pre-wrap leading-relaxed">{ticket.description}</p>
            ) : (
              <p className="text-body text-slate italic">No description provided.</p>
            )}
          </div>

          {/* Timeline placeholder — will be filled with ticket_events in Phase 3 polish */}
          <div className="rounded-lg border border-slate-lighter bg-white p-5">
            <h2 className="text-caption font-medium text-slate uppercase tracking-wide mb-4">Activity</h2>
            <div className="flex flex-col gap-3">
              <TimelineItem
                icon={<Clock size={13} />}
                text="Ticket created"
                time={format(createdAt, "MMM d 'at' HH:mm")}
              />
              {ticket.assigneeId && (
                <TimelineItem
                  icon={<UserCircle size={13} />}
                  text={`Assigned to ${ticket.assigneeId.slice(0, 8)}`}
                  time={format(updatedAt, "MMM d 'at' HH:mm")}
                />
              )}
              {ticket.status !== 'OPEN' && (
                <TimelineItem
                  icon={<Tag size={13} />}
                  text={`Status changed to ${ticket.status.replace('_', ' ')}`}
                  time={format(updatedAt, "MMM d 'at' HH:mm")}
                />
              )}
            </div>
          </div>
        </div>

        {/* Right: metadata */}
        <div className="rounded-lg border border-slate-lighter bg-white p-5 h-fit">
          <h2 className="text-caption font-medium text-slate uppercase tracking-wide mb-1">Details</h2>
          <MetaRow label="Status">
            <StatusBadge status={ticket.status} />
          </MetaRow>
          <MetaRow label="Priority">
            <PriorityBadge priority={ticket.priority} />
          </MetaRow>
          <MetaRow label="Created by">
            <div className="flex items-center gap-2">
              <Avatar name={ticket.creatorId.slice(0, 8)} size="sm" />
              <span className="font-mono text-data">{ticket.creatorId.slice(0, 8)}</span>
            </div>
          </MetaRow>
          <MetaRow label="Assigned to">
            {ticket.assigneeId ? (
              <div className="flex items-center gap-2">
                <Avatar name={ticket.assigneeId.slice(0, 8)} size="sm" />
                <span className="font-mono text-data">{ticket.assigneeId.slice(0, 8)}</span>
              </div>
            ) : (
              <span className="text-slate italic">Unassigned</span>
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
          <MetaRow label="Version">
            <span className="font-mono text-data text-slate">v{ticket.version}</span>
          </MetaRow>
        </div>
      </div>

      {ticket && (
        <StatusUpdateModal
          open={statusModalOpen}
          onClose={() => setStatusModalOpen(false)}
          ticketId={ticket.id}
          currentStatus={ticket.status}
        />
      )}
    </div>
  )
}

function TimelineItem({ icon, text, time }: { icon: React.ReactNode; text: string; time: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-slate-lighter text-slate mt-0.5">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-body text-ink">{text}</p>
        <p className="text-caption font-mono text-slate">{time}</p>
      </div>
    </div>
  )
}
