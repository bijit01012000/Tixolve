import { Link } from 'react-router-dom'
import { Ticket, AlertTriangle, CheckCircle, Clock, Plus, ArrowRight } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Button, StatusBadge, PriorityBadge, Skeleton, ErrorState } from '../../shared/ui'
import { useTickets } from '../tickets/api/ticketApi'
import { useAuth } from '../auth/AuthProvider'
import { useState } from 'react'
import { CreateTicketModal } from '../tickets/CreateTicketModal'

interface StatCardProps {
  icon:    React.ElementType
  label:   string
  value:   number | string
  color:   string
  loading: boolean
}

function StatCard({ icon: Icon, label, value, color, loading }: StatCardProps) {
  return (
    <div className="glow-top rounded-lg border border-hairline bg-surface p-5 flex items-center gap-4 shadow-card">
      <div className={`rounded-lg p-3 ring-1 ring-inset ${color}`}>
        <Icon size={20} aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-0.5">
        {loading
          ? <Skeleton className="h-7 w-12 rounded" />
          : <p className="text-display text-fg tabular-nums">{value}</p>
        }
        <p className="text-caption text-muted">{label}</p>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { user, isAdmin, isAgent } = useAuth()
  const [createOpen, setCreateOpen] = useState(false)

  const { data: openData,       isLoading: l1, isError: e1, refetch: r1 } = useTickets({ status: 'OPEN',        size: 5 })
  const { data: inProgressData, isLoading: l2 }                           = useTickets({ status: 'IN_PROGRESS',  size: 1 })
  const { data: escalatedData,  isLoading: l3 }                           = useTickets({ status: 'ESCALATED',    size: 1 })
  const { data: recentData,     isLoading: l4, isError: e4, refetch: r4 } = useTickets({ size: 5 })

  const isLoading = l1 || l2 || l3 || l4
  const isError   = e1 || e4

  const greeting = (() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  if (isError) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
        <ErrorState
          message="Failed to load dashboard data."
          onRetry={() => { r1(); r4() }}
        />
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 animate-fade-in">
      {/* Greeting header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-display text-fg">{greeting}{user?.name ? `, ${user.name.split(' ')[0]}` : ''}</h1>
          <p className="text-body text-slate mt-1">
            {isAdmin ? 'Admin dashboard — full system view' : isAgent ? 'Agent dashboard — your assigned tickets' : 'Your support overview'}
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus size={14} aria-hidden="true" />
          New ticket
        </Button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={Ticket}
          label="Open tickets"
          value={openData?.totalElements ?? 0}
          color="bg-teal-ghost text-teal ring-teal/30"
          loading={isLoading}
        />
        <StatCard
          icon={Clock}
          label="In progress"
          value={inProgressData?.totalElements ?? 0}
          color="bg-info-light text-info ring-info/30"
          loading={isLoading}
        />
        <StatCard
          icon={AlertTriangle}
          label="Escalated"
          value={escalatedData?.totalElements ?? 0}
          color="bg-amber-ghost text-amber ring-amber/30"
          loading={isLoading}
        />
      </div>

      {/* Recent tickets */}
      <div className="glow-top rounded-lg border border-hairline bg-surface shadow-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-hairline">
          <h2 className="text-subheading text-fg">Recent tickets</h2>
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1 text-caption text-teal hover:text-teal-light transition-colors font-medium focus-visible:ring-2 focus-visible:ring-teal rounded"
          >
            View all <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>

        {isLoading && (
          <div aria-busy="true" aria-label="Loading recent tickets">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-3.5 border-b border-hairline last:border-0">
                <Skeleton className="h-3 w-20 rounded" />
                <Skeleton className="h-3 flex-1 rounded" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && (recentData?.content.length === 0) && (
          <div className="flex flex-col items-center gap-3 py-12 text-center px-6">
            <CheckCircle size={24} className="text-success" aria-hidden="true" />
            <p className="text-body text-fg font-medium">All clear — no tickets yet</p>
            <p className="text-caption text-slate">Create a ticket when you need support.</p>
          </div>
        )}

          {!isLoading && (recentData?.content.length ?? 0) > 0 && (
            <div className="divide-y divide-hairline">
              {recentData!.content.map((ticket) => (
                <Link
                  key={ticket.id}
                  to={`/tickets/${ticket.id}`}
                  className="group flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3.5 hover:bg-teal-ghost/60 transition-colors"
                >
                  <span className="hidden sm:block font-mono text-data text-muted w-20 flex-shrink-0">
                    #{ticket.id.slice(0, 8).toUpperCase()}
                  </span>
                  {/* min-w keeps the subject on its own line when the row wraps on mobile */}
                  <span className="flex-1 min-w-[55%] text-body text-fg font-medium truncate">{ticket.subject}</span>
                  <span className="flex items-center gap-2 sm:ml-auto">
                    <StatusBadge status={ticket.status} />
                    <PriorityBadge priority={ticket.priority} />
                  </span>
                  <span className="hidden sm:block text-caption text-muted font-mono flex-shrink-0">
                    {format(parseISO(ticket.createdAt), 'MMM d')}
                  </span>
                  <ArrowRight
                    size={14}
                    className="hidden sm:block text-muted opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          )}
      </div>

      <CreateTicketModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}
