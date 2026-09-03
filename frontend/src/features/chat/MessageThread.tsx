import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Send, Sparkles, User, AlertTriangle, ArrowUpRight } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, Spinner, Skeleton } from '../../shared/ui'
import { CitationStrip } from './CitationChip'
import {
  useConversation, streamChat, chatKeys,
  type Message, type CitationRef,
} from './api/chatApi'

// A transient assistant message being streamed in — not yet persisted.
interface StreamingState {
  content:           string
  citations:         CitationRef[]
  escalated:         boolean
  escalatedTicketId: string | null
  done:              boolean
}

export function MessageThread({ conversationId }: { conversationId: string }) {
  const qc = useQueryClient()
  const { data: conversation, isLoading, isError } = useConversation(conversationId)

  const [draft, setDraft]           = useState('')
  const [pendingUser, setPending]   = useState<string | null>(null)
  const [streaming, setStreaming]   = useState<StreamingState | null>(null)
  const [sendError, setSendError]   = useState<string | null>(null)

  const abortRef  = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const isStreaming = streaming !== null && !streaming.done
  const isLocked    = conversation?.status === 'CLOSED'

  // Auto-scroll to the newest content as tokens arrive.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [conversation?.messages, pendingUser, streaming?.content])

  // Cancel any in-flight stream when leaving the conversation.
  useEffect(() => () => abortRef.current?.abort(), [conversationId])

  async function handleSend() {
    const content = draft.trim()
    if (!content || isStreaming) return

    setDraft('')
    setSendError(null)
    setPending(content)
    setStreaming({ content: '', citations: [], escalated: false, escalatedTicketId: null, done: false })

    abortRef.current = await streamChat(conversationId, content, {
      onToken: (token) => {
        setStreaming((s) => (s ? { ...s, content: s.content + token } : s))
      },
      onDone: (event) => {
        setStreaming((s) =>
          s ? { ...s, citations: event.citations, escalated: event.escalated,
                escalatedTicketId: event.escalatedTicketId, done: true } : s)
        // The server has persisted both messages — reload the canonical history,
        // then clear the transient optimistic state once it's in the cache.
        qc.invalidateQueries({ queryKey: chatKeys.detail(conversationId) })
        qc.invalidateQueries({ queryKey: chatKeys.all() })
        setPending(null)
        setStreaming(null)
      },
      onError: () => {
        setSendError('The assistant could not respond. Please try again.')
        setPending(null)
        setStreaming(null)
      },
    })
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const messages = conversation?.messages ?? []

  return (
    <div className="flex h-full flex-col">
      {/* Message scroll area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6">
          {/* Conversation-level escalation banner — persists after refetch, since
              a persisted message row doesn't carry the escalation flag itself. */}
          {conversation?.status === 'ESCALATED' && (
            <div className="flex items-center gap-2 rounded-lg border border-amber/30 bg-amber/10 px-4 py-2.5 text-caption text-amber">
              <AlertTriangle size={14} className="flex-shrink-0" aria-hidden="true" />
              <span className="flex-1">
                This conversation was escalated to a support ticket.
              </span>
              {conversation.escalatedTicketId && (
                <Link
                  to={`/tickets/${conversation.escalatedTicketId}`}
                  className="inline-flex items-center gap-0.5 font-medium underline hover:text-amber"
                >
                  View ticket <ArrowUpRight size={12} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}

          {isLoading && <ThreadSkeleton />}

          {isError && (
            <p className="py-10 text-center text-body text-slate">
              Failed to load this conversation.
            </p>
          )}

          {!isLoading && !isError && messages.length === 0 && !pendingUser && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="rounded-xl bg-teal/10 p-4">
                <Sparkles size={28} className="text-teal" aria-hidden="true" />
              </div>
              <p className="text-subheading text-fg">Ask about your company knowledge</p>
              <p className="max-w-sm text-body text-slate">
                Answers are grounded in your uploaded documents, with numbered
                citations you can expand to see the source.
              </p>
            </div>
          )}

          {messages.map((m) => <MessageRow key={m.id} message={m} />)}

          {/* Optimistic user message (echoed instantly while streaming) */}
          {pendingUser && <MessageRow message={optimisticUser(pendingUser)} />}

          {/* Streaming assistant message */}
          {streaming && (
            <AssistantBubble
              content={streaming.content}
              citations={streaming.citations}
              streaming={!streaming.done}
              escalated={streaming.escalated}
              escalatedTicketId={streaming.escalatedTicketId}
            />
          )}

          {sendError && (
            <p className="text-center text-caption text-error" role="alert">{sendError}</p>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="flex-shrink-0 border-t border-hairline bg-base px-4 py-3 sm:px-6">
        <div className="mx-auto max-w-3xl">
          {isLocked ? (
            <p className="py-2 text-center text-caption text-slate">
              This conversation is closed.
            </p>
          ) : (
            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder="Ask a question…"
                aria-label="Message"
                disabled={isStreaming}
                className={clsx(
                  'max-h-40 flex-1 resize-none rounded border border-hairline bg-surface px-3 py-2',
                  'text-body text-fg placeholder:text-faint',
                  'focus:border-teal/60 focus:outline-none focus:ring-2 focus:ring-teal/40 focus:shadow-glow',
                  'disabled:bg-base disabled:text-faint',
                )}
              />
              <Button
                onClick={handleSend}
                disabled={!draft.trim() || isStreaming}
                aria-label="Send message"
                className="h-9 flex-shrink-0"
              >
                {isStreaming ? <Spinner size="sm" /> : <Send size={15} aria-hidden="true" />}
              </Button>
            </div>
          )}
          <p className="mt-1.5 text-center text-[10px] text-slate">
            Enter to send · Shift+Enter for a new line
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Message rendering ─────────────────────────────────────────────────────────

function MessageRow({ message }: { message: Message }) {
  if (message.role === 'USER') {
    return (
      <div className="flex justify-end gap-3">
        <div className="max-w-[85%] rounded-lg rounded-tr-sm bg-teal-ghost px-4 py-2.5 text-body text-fg ring-1 ring-inset ring-teal/25">
          <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        </div>
        <Bubble icon={<User size={14} />} tone="user" />
      </div>
    )
  }
  return (
    <AssistantBubble content={message.content} citations={message.citations} />
  )
}

function AssistantBubble({
  content, citations, streaming, escalated, escalatedTicketId,
}: {
  content:            string
  citations:          CitationRef[]
  streaming?:         boolean
  escalated?:         boolean
  escalatedTicketId?: string | null
}) {
  return (
    <div className="flex justify-start gap-3">
      <Bubble icon={<Sparkles size={14} />} tone="assistant" />
      <div className="max-w-[85%] rounded-lg rounded-tl-sm border border-hairline bg-surface px-4 py-2.5">
        <p className="whitespace-pre-wrap text-body leading-relaxed text-fg">
          {content}
          {streaming && (
            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-teal align-middle" aria-hidden="true" />
          )}
        </p>

        {!streaming && <CitationStrip citations={citations} />}

        {escalated && (
          <div className="mt-2 flex items-center gap-2 rounded border border-amber/30 bg-amber/10 px-3 py-2 text-caption text-amber">
            <AlertTriangle size={13} className="flex-shrink-0" aria-hidden="true" />
            <span className="flex-1">This was escalated to a support ticket.</span>
            {escalatedTicketId && (
              <Link
                to={`/tickets/${escalatedTicketId}`}
                className="inline-flex items-center gap-0.5 font-medium underline hover:text-amber"
              >
                View <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Bubble({ icon, tone }: { icon: React.ReactNode; tone: 'user' | 'assistant' }) {
  return (
    <span
      className={clsx(
        'mt-0.5 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full',
        tone === 'assistant' ? 'bg-teal-ghost text-teal' : 'bg-slate-lighter text-muted',
      )}
      aria-hidden="true"
    >
      {icon}
    </span>
  )
}

function ThreadSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="flex justify-end"><Skeleton className="h-12 w-1/2 rounded-lg" /></div>
      <div className="flex justify-start"><Skeleton className="h-24 w-2/3 rounded-lg" /></div>
      <div className="flex justify-end"><Skeleton className="h-10 w-2/5 rounded-lg" /></div>
    </div>
  )
}

// A local, non-persisted user message to echo instantly while the server streams.
function optimisticUser(content: string): Message {
  return {
    id:             'optimistic-user',
    conversationId: '',
    role:           'USER',
    content,
    citations:      [],
    createdAt:      new Date().toISOString(),
  }
}
