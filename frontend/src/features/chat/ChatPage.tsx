import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { Plus, MessageSquare, PanelLeftOpen } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, Skeleton, EmptyState } from '../../shared/ui'
import { MessageThread } from './MessageThread'
import { NEW_TITLE, useConversations, useCreateConversation } from './api/chatApi'

export function ChatPage() {
  const { conversationId } = useParams<{ conversationId: string }>()
  const navigate = useNavigate()
  const [mobileListOpen, setMobileListOpen] = useState(false)

  const { data, isLoading } = useConversations({ size: 50 })
  const createConversation  = useCreateConversation()

  async function handleNew() {
    // The hook already shows a toast if this fails.
    const conversation = await createConversation.mutateAsync(NEW_TITLE).catch(() => null)
    if (!conversation) return
    setMobileListOpen(false)
    navigate(`/chat/${conversation.id}`)
  }

  const conversations = data?.content ?? []

  return (
    <div className="relative flex h-full overflow-hidden">
      {/* Conversation list — persistent on desktop, drawer on mobile */}
      <aside
        className={clsx(
          'flex w-72 flex-shrink-0 flex-col border-r border-hairline bg-ink md:bg-ink/60',
          'md:relative md:translate-x-0',
          'absolute inset-y-0 left-0 z-20 transition-transform duration-200',
          mobileListOpen ? 'translate-x-0 shadow-modal' : '-translate-x-full md:shadow-none',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-hairline px-4 py-3">
          <span className="text-caption font-medium uppercase tracking-wide text-slate">
            Conversations
          </span>
          <Button size="sm" onClick={handleNew} loading={createConversation.isPending}>
            <Plus size={14} aria-hidden="true" />
            New
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {isLoading && (
            <div className="flex flex-col gap-1.5 p-1" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded" />
              ))}
            </div>
          )}

          {!isLoading && conversations.length === 0 && (
            <p className="px-3 py-6 text-center text-caption text-slate">
              No conversations yet. Start one to begin.
            </p>
          )}

          {conversations.map((c) => {
            const active = c.id === conversationId
            return (
              <Link
                key={c.id}
                to={`/chat/${c.id}`}
                onClick={() => setMobileListOpen(false)}
                className={clsx(
                  'group flex flex-col gap-0.5 rounded px-3 py-2 transition-colors',
                  active ? 'bg-teal/10' : 'hover:bg-slate-lighter/60',
                )}
              >
                <span className="flex items-center gap-2">
                  <span className={clsx(
                    'truncate text-body font-medium',
                    active ? 'text-teal' : 'text-fg',
                  )}>
                    {c.title}
                  </span>
                  {c.status === 'ESCALATED' && (
                    <span className="ml-auto flex-shrink-0 rounded-sm bg-amber/15 px-1 text-[10px] font-mono text-amber">
                      ESC
                    </span>
                  )}
                </span>
                <span className="font-mono text-[10px] text-slate">
                  {format(parseISO(c.updatedAt), 'MMM d, HH:mm')}
                </span>
              </Link>
            )
          })}
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileListOpen && (
        <div
          className="absolute inset-0 z-10 bg-black/30 md:hidden"
          onClick={() => setMobileListOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Thread pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile: open conversation list */}
        <button
          onClick={() => setMobileListOpen(true)}
          className="flex items-center gap-2 border-b border-hairline px-4 py-2 text-caption text-slate md:hidden"
        >
          <PanelLeftOpen size={15} aria-hidden="true" />
          Conversations
        </button>

        {conversationId ? (
          <MessageThread key={conversationId} conversationId={conversationId} onNew={handleNew} />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              icon={MessageSquare}
              heading="Select a conversation"
              body="Pick a conversation from the list, or start a new one to ask the AI assistant about your company knowledge."
              action={
                <Button size="sm" onClick={handleNew} loading={createConversation.isPending}>
                  <Plus size={14} aria-hidden="true" />
                  New conversation
                </Button>
              }
            />
          </div>
        )}
      </div>
    </div>
  )
}
