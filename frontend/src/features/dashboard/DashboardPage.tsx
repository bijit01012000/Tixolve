import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format, formatDistanceToNow, parseISO } from 'date-fns'
import { ArrowRight, ArrowUp, BookOpen, CheckCircle2, MessageSquare, Plus, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, ErrorState, PriorityBadge, Skeleton, Spinner, StatusBadge } from '../../shared/ui'
import { useAuth } from '../auth/AuthProvider'
import { NEW_TITLE, useConversations, useCreateConversation } from '../chat/api/chatApi'
import { useDocuments } from '../knowledge/api/knowledgeApi'
import { CreateTicketModal } from '../tickets/CreateTicketModal'
import { useTickets, type TicketStatus } from '../tickets/api/ticketApi'

const STATUSES: { status: TicketStatus; label: string; color: string }[] = [
  { status: 'OPEN',        label: 'Open',        color: 'bg-teal' },
  { status: 'IN_PROGRESS', label: 'In progress', color: 'bg-teal-light' },
  { status: 'ESCALATED',   label: 'Escalated',   color: 'bg-amber' },
  { status: 'RESOLVED',    label: 'Resolved',    color: 'bg-success' },
  { status: 'CLOSED',      label: 'Closed',      color: 'bg-slate-dark' },
]

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { user, isAgent } = useAuth()
  const [createOpen, setCreateOpen] = useState(false)

  return (
    <div className="mx-auto flex max-w-6xl animate-fade-in flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      <AskHero name={user.name.split(' ')[0]} />

      <TicketOverview title={isAgent ? 'Workspace tickets' : 'Your tickets'} onCreate={() => setCreateOpen(true)} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <RecentTickets onCreate={() => setCreateOpen(true)} />
        <div className="flex flex-col gap-6">
          <RecentChats />
          <KnowledgeCard />
        </div>
      </div>

      <CreateTicketModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  )
}

/** Asking a question is the main thing people come to do, so it leads the page. */
function AskHero({ name }: { name: string }) {
  const [question, setQuestion] = useState('')
  const create   = useCreateConversation()
  const navigate = useNavigate()

  async function ask(e: React.FormEvent) {
    e.preventDefault()
    const text = question.trim()
    if (!text) return
    const conversation = await create.mutateAsync(NEW_TITLE).catch(() => null) // the hook shows the error
    if (conversation) navigate(`/chat/${conversation.id}`, { state: { question: text } })
  }

  return (
    <section className="relative overflow-hidden rounded-xl border border-hairline bg-surface/70 px-5 py-7 shadow-card sm:px-8 sm:py-9">
      <div
        className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-teal/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative">
        <h2 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-fg sm:text-[2rem]">
          {greeting()}{name && `, ${name}`}
        </h2>
        <p className="mt-1.5 text-[15px] text-muted">Ask a question and get an answer from your company documents.</p>

        <form
          onSubmit={ask}
          className="mt-5 flex max-w-2xl items-center gap-2 rounded-xl border border-white/10 bg-base/80 p-2 pl-4 transition-all focus-within:border-teal/50 focus-within:shadow-glow"
        >
          <Sparkles size={17} className="flex-shrink-0 text-teal" aria-hidden="true" />
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="What is the warranty period for the TIX-4400?"
            aria-label="Ask the AI assistant"
            maxLength={4000}
            className="h-9 min-w-0 flex-1 bg-transparent text-[15px] text-fg placeholder:text-faint focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          <button
            type="submit"
            disabled={!question.trim() || create.isPending}
            aria-label="Ask"
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-teal text-[#07181A] transition-colors hover:bg-teal-light disabled:bg-white/5 disabled:text-faint"
          >
            {create.isPending ? <Spinner size="sm" /> : <ArrowUp size={18} aria-hidden="true" />}
          </button>
        </form>
      </div>
    </section>
  )
}

function useCount(status: TicketStatus) {
  const { data, isLoading, isError, refetch } = useTickets({ status, size: 1 })
  return { count: data?.totalElements ?? 0, isLoading, isError, refetch }
}

/** One bar showing how all tickets split by status, with a link for each status. */
function TicketOverview({ title, onCreate }: { title: string; onCreate: () => void }) {
  const counts = [
    useCount('OPEN'), useCount('IN_PROGRESS'), useCount('ESCALATED'), useCount('RESOLVED'), useCount('CLOSED'),
  ]
  const loading = counts.some((c) => c.isLoading)
  const total   = counts.reduce((sum, c) => sum + c.count, 0)

  if (counts.some((c) => c.isError)) {
    return (
      <Card title={title}>
        <ErrorState message="We couldn't load the ticket counts." onRetry={() => counts.forEach((c) => c.refetch())} />
      </Card>
    )
  }

  return (
    <Card
      title={title}
      action={<Button size="sm" onClick={onCreate}><Plus size={14} aria-hidden="true" /> New ticket</Button>}
    >
      <div className="px-5 pb-5">
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-white/5" aria-hidden="true">
          {!loading && STATUSES.map(({ status, color }, i) => counts[i].count > 0 && (
            <span key={status} className={clsx('transition-all duration-300', color)} style={{ width: `${(counts[i].count / total) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-x-2 gap-y-1 sm:grid-cols-5">
          {STATUSES.map(({ status, label, color }, i) => (
            <li key={status}>
              <Link
                to={`/tickets?status=${status}`}
                className="group -mx-2 block rounded px-2 py-1.5 transition-colors hover:bg-white/5"
              >
                {loading
                  ? <Skeleton className="my-1 h-7 w-10" />
                  : <span className="block text-[1.75rem] font-semibold leading-9 tabular-nums text-fg">{counts[i].count}</span>}
                <span className="flex items-center gap-2 text-caption text-muted group-hover:text-fg">
                  <span className={clsx('h-2 w-2 rounded-full', color)} aria-hidden="true" /> {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

function RecentTickets({ onCreate }: { onCreate: () => void }) {
  const { data, isLoading, isError, refetch } = useTickets({ size: 6 })

  return (
    <Card title="Latest tickets" action={<MoreLink to="/tickets">All tickets</MoreLink>}>
      {isLoading && <RowSkeletons rows={6} />}
      {isError && <ErrorState message="We couldn't load your tickets." onRetry={refetch} />}
      {data?.content.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <CheckCircle2 size={26} className="text-success" aria-hidden="true" />
          <p className="text-body text-muted">No tickets yet. Create one when you need help from the team.</p>
          <Button size="sm" variant="secondary" onClick={onCreate}>Create a ticket</Button>
        </div>
      )}
      {!!data?.content.length && (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {data.content.map((t) => (
            <li key={t.id}>
              <Link to={`/tickets/${t.id}`} className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-medium text-fg">{t.subject}</span>
                  <span className="font-mono text-caption text-faint">
                    #{t.id.slice(0, 8).toUpperCase()}, {format(parseISO(t.createdAt), 'MMM d')}
                  </span>
                </span>
                <span className="flex flex-shrink-0 items-center gap-2">
                  <PriorityBadge priority={t.priority} />
                  <StatusBadge status={t.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function RecentChats() {
  const { data, isLoading, isError } = useConversations({ size: 4 })
  return (
    <Card title="Your recent chats" action={<MoreLink to="/chat">All chats</MoreLink>}>
      {isLoading && <RowSkeletons rows={3} />}
      {isError && <p className="px-5 pb-5 text-body text-muted">Chats are unavailable right now.</p>}
      {data?.content.length === 0 && (
        <p className="px-5 pb-5 text-body text-muted">Questions you ask will appear here.</p>
      )}
      {!!data?.content.length && (
        <ul className="px-2 pb-2">
          {data.content.map((c) => (
            <li key={c.id}>
              <Link to={`/chat/${c.id}`} className="flex items-start gap-3 rounded px-3 py-2 transition-colors hover:bg-white/5">
                <MessageSquare size={15} className="mt-0.5 flex-shrink-0 text-teal" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate text-body text-fg">{c.title}</span>
                  <span className="text-caption text-faint">{formatDistanceToNow(parseISO(c.updatedAt), { addSuffix: true })}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function KnowledgeCard() {
  const { data, isLoading } = useDocuments({ size: 1 })
  const count = data?.totalElements ?? 0
  return (
    <Link
      to="/knowledge"
      className="group flex items-center gap-4 rounded-xl border border-hairline bg-surface/80 p-5 shadow-card transition-colors hover:border-teal/40"
    >
      <span className="rounded-lg bg-teal-ghost p-2.5 text-teal"><BookOpen size={20} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-medium text-fg">Knowledge base</span>
        <span className="text-caption text-muted">
          {isLoading ? 'Loading…' : count === 0 ? 'No documents yet' : `${count} document${count === 1 ? '' : 's'} the assistant can use`}
        </span>
      </span>
      <ArrowRight size={16} className="text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-teal" aria-hidden="true" />
    </Link>
  )
}

function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="h-fit overflow-hidden rounded-xl border border-hairline bg-surface/80 shadow-card">
      <div className="flex items-center justify-between gap-3 px-5 py-4">
        <h2 className="text-subheading text-fg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function MoreLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded text-caption font-medium text-teal hover:text-teal-light">
      {children} <ArrowRight size={13} aria-hidden="true" />
    </Link>
  )
}

function RowSkeletons({ rows }: { rows: number }) {
  return (
    <div className="flex flex-col gap-4 px-5 pb-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-5 w-full" />)}
    </div>
  )
}
