import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../../shared/lib/axios'
import keycloak from '../../../shared/lib/keycloak'

// ── Types ─────────────────────────────────────────────────────────────────────
// Mirror chat-service DTOs (ConversationResponse / MessageResponse / StreamDoneEvent).

export type ConversationStatus = 'ACTIVE' | 'ESCALATED' | 'CLOSED'
export type MessageRole        = 'USER' | 'ASSISTANT'

export interface CitationRef {
  chunkId:    string
  documentId: string
  filename:   string
  chunkIndex: number
  snippet:    string | null   // null on messages saved before snippets existed
}

export interface Message {
  id:             string
  conversationId: string
  role:           MessageRole
  content:        string
  citations:      CitationRef[]
  createdAt:      string
}

export interface Conversation {
  id:                string
  tenantId:          string
  userId:            string
  title:             string
  status:            ConversationStatus
  escalatedTicketId: string | null
  createdAt:         string
  updatedAt:         string
  messages:          Message[] | null   // null when listing, populated on GET /{id}
}

export interface ConversationPage {
  content:       Conversation[]
  page:          number
  size:          number
  totalElements: number
  totalPages:    number
}

// Payload of the final SSE event (name="done").
export interface StreamDoneEvent {
  messageId:         string
  citations:         CitationRef[]
  escalated:         boolean
  escalatedTicketId: string | null
}

// chat-service renames a conversation with this exact title after its first question.
export const NEW_TITLE = 'New conversation'

// ── Query keys ────────────────────────────────────────────────────────────────

export const chatKeys = {
  all:    () => ['conversations'] as const,
  list:   (params: object) => ['conversations', 'list', params] as const,
  detail: (id: string)     => ['conversations', 'detail', id] as const,
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

interface ConversationListParams {
  page?: number
  size?: number
}

export function useConversations(params: ConversationListParams = {}) {
  const { page = 0, size = 20 } = params
  return useQuery({
    queryKey: chatKeys.list({ page, size }),
    queryFn: async (): Promise<ConversationPage> => {
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      const res = await api.get(`/api/chat/conversations?${query}`)
      return res.data
    },
  })
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: chatKeys.detail(id),
    queryFn: async (): Promise<Conversation> => {
      const res = await api.get(`/api/chat/conversations/${id}`)
      return res.data
    },
    enabled: !!id,
    // After an escalation the ticket is created through Kafka a few seconds later.
    // Poll until its ID arrives, but give up after a minute.
    refetchInterval: (query) => {
      const c = query.state.data
      const waiting = c?.status === 'ESCALATED' && !c.escalatedTicketId
      return waiting && Date.now() - Date.parse(c.updatedAt) < 60_000 ? 2500 : false
    },
  })
}

export function useCreateConversation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (title: string): Promise<Conversation> => {
      const res = await api.post('/api/chat/conversations', { title })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: chatKeys.all() })
    },
    onError: () => {
      toast.error('Failed to start a new conversation.')
    },
  })
}

// ── SSE streaming ───────────────────────────────────────────────────────────
// The chat endpoint is POST + text/event-stream. The browser EventSource API
// only supports GET, so we stream the response body with fetch + a ReadableStream
// reader and parse the SSE frames ourselves.
//
// chat-service emits:
//   data:<token>            (one per LLM output token, default "message" event)
//   event:done\ndata:{json} (StreamDoneEvent — messageId, citations, escalation)

export interface StreamCallbacks {
  onToken: (token: string) => void
  onDone:  (event: StreamDoneEvent) => void
  onError: (error: Error) => void
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

/**
 * Sends a message and streams the answer. Returns a function that cancels it.
 * Exactly one of onDone / onError is called, unless the caller cancels first.
 */
export function streamChat(conversationId: string, content: string, cb: StreamCallbacks): () => void {
  const controller = new AbortController()

  run().catch((err: Error) => {
    if (!controller.signal.aborted) cb.onError(err)
  })
  return () => controller.abort()

  async function run() {
    // Mirror the axios interceptor: refresh the token if it expires soon.
    await keycloak.updateToken(30).catch(() => keycloak.login())

    const res = await fetch(`${API_BASE}/api/chat/conversations/${conversationId}/messages`, {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept:         'text/event-stream',
        Authorization:  `Bearer ${keycloak.token}`,
      },
      body:   JSON.stringify({ content }),
      signal: controller.signal,
    })
    if (res.status === 401) { await keycloak.login(); return }
    if (res.status === 429) throw new Error('You are sending messages too quickly. Wait a moment and try again.')
    if (!res.ok || !res.body) throw new Error('The assistant could not respond. Please try again.')

    const reader  = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    // SSE frames are separated by a blank line.
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const { event, data } = parseFrame(buffer.slice(0, boundary))
        buffer = buffer.slice(boundary + 2)
        if (controller.signal.aborted) return

        if (event === 'done') { cb.onDone(JSON.parse(data) as StreamDoneEvent); return }
        if (event === 'error') throw new Error(data || 'The assistant could not respond. Please try again.')
        if (data) cb.onToken(data)
      }
    }
    // The server closed the stream without a "done" event, for example after an LLM error.
    throw new Error('The answer was interrupted. Please try again.')
  }
}

function parseFrame(frame: string) {
  let event = 'message'
  const data: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    // Spring writes "data:" with no space after it, so keep the rest as is: a
    // leading space belongs to the token and separates it from the previous word.
    else if (line.startsWith('data:')) data.push(line.slice(5))
  }
  return { event, data: data.join('\n') }
}
