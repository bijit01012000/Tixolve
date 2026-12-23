import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, LifeBuoy, Plus, Sparkles } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, ErrorState, Spinner, Skeleton } from '../../shared/ui'
import { useAuth } from '../auth/AuthProvider'
import { AnswerText } from './AnswerText'
import { useConversation, streamChat, chatKeys, type Conversation, type Message } from './api/chatApi'

const SUGGESTIONS = [
  'What is the warranty period for the TIX-4400?',
  'Summarise the key points of our handbook',
  'What should I do if a device fails under warranty?',
]

export function MessageThread({ conversationId, onNew }: { conversationId: string; onNew: () => void }) {
  const qc = useQueryClient()
  const { user } = useAuth()
  const { data: conversation, isLoading, isError, refetch } = useConversation(conversationId)

  // The question in flight and the answer so far. Both are dropped once the saved
  // messages have been fetched, so the thread never flickers in between.
  const [pending, setPending] = useState<{ question: string; answer: string } | null>(null)
  const [error, setError]     = useState<string | null>(null)
  const [draft, setDraft]     = useState('')

  const cancelRef = useRef<(() => void) | null>(null)
  const endRef    = useRef<HTMLDivElement>(null)

  useEffect(() => () => cancelRef.current?.(), [])

  const messages = conversation?.messages ?? []
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, pending?.answer, pending?.question, error])

  function send(text: string) {
    const question = text.trim()
    if (!question || pending) return
    setDraft('')
    setError(null)
    setPending({ question, answer: '' })

    const finish = async () => {
      await qc.invalidateQueries({ queryKey: chatKeys.all() })
      setPending(null)
    }
    cancelRef.current = streamChat(conversationId, question, {
      onToken: (token) => setPending((p) => p && { ...p, answer: p.answer + token }),
      onDone:  () => void finish(),
      onError: (e) => { setError(e.message); void finish() },
    })
  }

  // The dashboard can open a new conversation with a question already typed.
  const location = useLocation()
  const navigate = useNavigate()
  const initialQuestion = (location.state as { question?: string } | null)?.question
  const sentInitial = useRef(false)
  useEffect(() => {
    if (!initialQuestion || !conversation || sentInitial.current) return
    sentInitial.current = true
    navigate(location.pathname, { replace: true, state: null }) // so a reload does not resend it
    send(initialQuestion)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion, conversation])

  if (isError) return <ErrorState message="We couldn't load this conversation. It may belong to someone else." onRetry={refetch} />

  const isEmpty = !isLoading && messages.length === 0 && !pending

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6" aria-live="polite">
          {isLoading && <ThreadSkeleton />}

          {isEmpty && (
            <div className="flex animate-fade-in flex-col items-center gap-3 pt-[10vh] text-center">
              <AssistantMark large />
              <h2 className="mt-2 text-heading text-fg">What would you like to know?</h2>
              <p className="max-w-md text-body text-muted">
                Answers come from your company documents, with sources you can open. If the documents don't cover it, a support ticket is created for you.
              </p>
              <div className="mt-4 flex w-full max-w-lg flex-col gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-hairline bg-surface/70 px-4 py-3 text-left text-body text-fg transition-colors hover:border-teal/40 hover:bg-teal-ghost"
                  >
                    {s}
                    <ArrowUpRight size={15} className="flex-shrink-0 text-faint group-hover:text-teal" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => <MessageRow key={m.id} message={m} />)}

          {pending && (
            <>
              {/* Once the refetch brings in the saved question, do not show it twice. */}
              {messages.at(-1)?.content !== pending.question && messages.at(-2)?.content !== pending.question && (
                <Question text={pending.question} />
              )}
              {messages.at(-1)?.role !== 'ASSISTANT' || messages.at(-2)?.content !== pending.question ? (
                <Answer>
                  {pending.answer
                    ? <AnswerText content={pending.answer} citations={[]} />
                    : <p className="flex items-center gap-2 pt-1 text-body text-muted"><Spinner size="sm" className="text-teal" /> Searching your documents…</p>}
                </Answer>
              ) : null}
            </>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-error/30 bg-error-light px-4 py-3 text-body text-error">{error}</p>
          )}
          {conversation?.status === 'ESCALATED' && <EscalationCard conversation={conversation} />}
          <div ref={endRef} />
        </div>
      </div>

      <div className="flex-shrink-0 px-4 pb-4 pt-2 sm:px-6">
        <div className="mx-auto max-w-3xl">
          {conversation && conversation.userId !== user.id ? (
            <p className="rounded-lg border border-hairline bg-surface px-4 py-3 text-center text-body text-muted">
              You're viewing a customer's chat. Reply on the linked ticket.
            </p>
          ) : conversation && conversation.status !== 'ACTIVE' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-surface px-4 py-3">
              <p className="text-body text-muted">This chat is with the support team now.</p>
              <Button size="sm" onClick={onNew}><Plus size={14} aria-hidden="true" /> New chat</Button>
            </div>
          ) : (
            <Composer draft={draft} onDraft={setDraft} onSend={() => send(draft)} busy={!!pending} />
          )}
        </div>
      </div>
    </div>
  )
}

function Composer({ draft, onDraft, onSend, busy }: {
  draft: string; onDraft: (v: string) => void; onSend: () => void; busy: boolean
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  // Grow with the text, up to max-h.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [draft])

  // Return the cursor to the box when the answer is finished.
  useEffect(() => { if (!busy) ref.current?.focus() }, [busy])

  return (
    <div className="flex items-end gap-2 rounded-xl border border-hairline bg-surface p-2 shadow-card transition-all focus-within:border-teal/50 focus-within:shadow-glow">
      <textarea
        ref={ref}
        value={draft}
        onChange={(e) => onDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (!busy) onSend()
          }
        }}
        rows={1}
        maxLength={4000}
        placeholder="Ask about your company documents…"
        aria-label="Message"
        className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] leading-6 text-fg placeholder:text-faint focus-visible:ring-0 focus-visible:ring-offset-0"
      />
      <button
        onClick={onSend}
        disabled={!draft.trim() || busy}
        aria-label="Send message"
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-teal text-[#07181A] transition-colors hover:bg-teal-light disabled:bg-white/5 disabled:text-faint"
      >
        {busy ? <Spinner size="sm" /> : <ArrowUp size={18} aria-hidden="true" />}
      </button>
    </div>
  )
}

function MessageRow({ message }: { message: Message }) {
  return message.role === 'USER'
    ? <Question text={message.content} />
    : <Answer><AnswerText content={message.content} citations={message.citations} /></Answer>
}

function Question({ text }: { text: string }) {
  return (
    <div className="flex justify-end">
      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-br-sm bg-teal-dark px-4 py-2.5 text-[15px] leading-relaxed text-fg">
        {text}
      </p>
    </div>
  )
}

function Answer({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <AssistantMark />
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
    </div>
  )
}

function AssistantMark({ large }: { large?: boolean }) {
  return (
    <span
      className={clsx(
        'flex flex-shrink-0 items-center justify-center bg-gradient-to-br from-teal to-teal-dark text-[#07181A]',
        large ? 'h-12 w-12 rounded-xl shadow-glow' : 'h-7 w-7 rounded-md',
      )}
      aria-hidden="true"
    >
      <Sparkles size={large ? 22 : 14} />
    </span>
  )
}

function EscalationCard({ conversation }: { conversation: Conversation }) {
  return (
    <div className="flex animate-fade-in flex-wrap items-center gap-3 rounded-lg border border-amber/30 bg-amber-ghost px-4 py-3">
      <LifeBuoy size={18} className="flex-shrink-0 text-amber" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-body font-medium text-fg">Handed over to the support team</p>
        <p className="text-caption text-muted">
          {conversation.escalatedTicketId ? "We'll notify you when the ticket changes." : 'Creating your ticket…'}
        </p>
      </div>
      {conversation.escalatedTicketId ? (
        <Link
          to={`/tickets/${conversation.escalatedTicketId}`}
          className="inline-flex items-center gap-1 rounded text-body font-medium text-amber hover:text-amber-light"
        >
          View ticket <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      ) : <Spinner size="sm" className="text-amber" />}
    </div>
  )
}

function ThreadSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading conversation">
      <Skeleton className="ml-auto h-11 w-1/2 rounded-xl" />
      <Skeleton className="h-24 w-4/5 rounded-xl" />
      <Skeleton className="ml-auto h-11 w-2/5 rounded-xl" />
    </div>
  )
}
