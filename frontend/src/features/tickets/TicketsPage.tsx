import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus, Ticket as TicketIcon, ChevronRight } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import {
  Button, StatusBadge, PriorityBadge,
  Skeleton, SkeletonRow, EmptyState, ErrorState, Pagination,
} from '../../shared/ui'
import type { TicketStatus } from './api/ticketApi'
import { useTickets } from './api/ticketApi'
import { CreateTicketModal } from './CreateTicketModal'

const STATUS_FILTERS: { value: TicketStatus | ''; label: string }[] = [
  { value: '',            label: 'All' },
  { value: 'OPEN',        label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'ESCALATED',   label: 'Escalated' },
  { value: 'RESOLVED',    label: 'Resolved' },
  { value: 'CLOSED',      label: 'Closed' },
]

function formatId(id: string) {
  return `#${id.slice(0, 8).toUpperCase()}`
}

export function TicketsPage() {
  const [page,       setPage]       = useState(0)
  const [params, setParams]         = useSearchParams()
  const requested = params.get('status')
  const status    = STATUS_FILTERS.find((f) => f.value === requested)?.value ?? ''
  const [createOpen, setCreateOpen] = useState(false)

  const { data, isLoading, isError, refetch } = useTickets({ page, size: 20, status })

  function handleFilterChange(s: TicketStatus | '') {
    setParams(s ? { status: s } : {})
    setPage(0)
  }

  return (
    <div className="flex flex-col h-full">
      {/* Page header */}
      <div className="flex items-center justify-between gap-4 border-b border-hairline px-6 py-4 flex-shrink-0">
        <div>
          <p className="text-caption text-slate">
            {data ? `${data.totalElements} ticket${data.totalElements !== 1 ? 's' : ''}` : ' '}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus size={14} aria-hidden="true" />
          New ticket
        </Button>
      </div>

      {/* Status filter chips */}
      <div
        role="group"
        aria-label="Filter by status"
        className="flex gap-1.5 overflow-x-auto px-6 py-3 border-b border-hairline flex-shrink-0"
      >
        {STATUS_FILTERS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => handleFilterChange(value)}
            className={`
              whitespace-nowrap rounded-full px-3 py-1 text-caption font-medium transition-all duration-150
              focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none
              ${status === value
                ? 'bg-teal text-[#07181A] shadow-glow'
                : 'bg-slate-lighter text-slate hover:bg-white/10 hover:text-fg'
              }
            `}
            aria-pressed={status === value}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && (
          <div aria-busy="true" aria-label="Loading tickets">
            {/* Table header skeleton */}
            <div className="hidden sm:grid grid-cols-[140px_1fr_100px_90px_140px] gap-4 px-6 py-2.5 border-b border-hairline">
              {['ID', 'Subject', 'Status', 'Priority', 'Created'].map((h) => (
                <Skeleton key={h} className="h-3 w-16 rounded" />
              ))}
            </div>
            {Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)}
          </div>
        )}

        {isError && (
          <ErrorState
            message="We couldn't load your tickets. Check your connection and try again."
            onRetry={refetch}
          />
        )}

        {!isLoading && !isError && data?.content.length === 0 && (
          <EmptyState
            icon={TicketIcon}
            heading={status ? 'No tickets match this filter' : 'No tickets yet'}
            body={status
              ? 'Try a different status filter or clear it to see all tickets.'
              : 'Create your first support ticket to get started.'
            }
            action={
              status
                ? <Button variant="secondary" size="sm" onClick={() => handleFilterChange('')}>Clear filter</Button>
                : <Button size="sm" onClick={() => setCreateOpen(true)}><Plus size={14} />New ticket</Button>
            }
          />
        )}

        {!isLoading && !isError && (data?.content.length ?? 0) > 0 && (
          <>
            {/* Desktop table */}
            <div className="hidden sm:block" role="table" aria-label="Tickets">
              <div
                role="row"
                className="grid grid-cols-[100px_1fr_120px_84px_110px_24px] gap-4 px-6 py-2.5 border-b border-hairline"
              >
                {['ID', 'Subject', 'Status', 'Priority', 'Created', ''].map((h, i) => (
                  <span key={i} role="columnheader" className="text-caption font-medium text-slate">
                    {h}
                  </span>
                ))}
              </div>
              {data!.content.map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/tickets/${ticket.id}`}
                  role="row"
                  className="grid grid-cols-[100px_1fr_120px_84px_110px_24px] gap-4 px-6 py-3 border-b border-hairline items-center hover:bg-teal/5 transition-colors duration-100 group"
                  aria-label={`Ticket ${formatId(ticket.id)}: ${ticket.subject}`}
                >
                  <span role="cell" className="font-mono text-data text-slate">{formatId(ticket.id)}</span>
                  <span role="cell" className="text-body text-fg font-medium truncate">{ticket.subject}</span>
                  <span role="cell"><StatusBadge status={ticket.status} /></span>
                  <span role="cell"><PriorityBadge priority={ticket.priority} /></span>
                  <span role="cell" className="text-caption text-slate font-mono">
                    {format(parseISO(ticket.createdAt), 'MMM d, yyyy')}
                  </span>
                  <span role="cell" className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight size={16} className="text-slate" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>

            {/* Mobile cards */}
            <div className="sm:hidden flex flex-col divide-y divide-hairline">
              {data!.content.map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/tickets/${ticket.id}`}
                  className="flex flex-col gap-2 p-4 hover:bg-teal/5 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-body text-fg truncate-2">{ticket.subject}</span>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-data text-slate">{formatId(ticket.id)}</span>
                    <PriorityBadge priority={ticket.priority} />
                    <span className="text-caption text-slate ml-auto font-mono">
                      {format(parseISO(ticket.createdAt), 'MMM d')}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex justify-center border-t border-hairline px-6 py-3 flex-shrink-0">
          <Pagination page={page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}

      <CreateTicketModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}

