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
 * Opens the SSE stream for a chat message. Returns an AbortController so the
 * caller can cancel an in-flight stream (e.g. on unmount or navigation).
 */
export async function streamChat(
  conversationId: string,
  content: string,
  cb: StreamCallbacks,
): Promise<AbortController> {
  const controller = new AbortController()

  // Mirror the axios interceptor: refresh the token if it expires soon.
  if (keycloak.authenticated) {
    await keycloak.updateToken(30).catch(() => keycloak.login())
  }

  const run = async () => {
    try {
      const res = await fetch(
        `${API_BASE}/api/chat/conversations/${conversationId}/messages`,
        {
          method:  'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept':       'text/event-stream',
            Authorization:  `Bearer ${keycloak.token}`,
          },
          body:   JSON.stringify({ content }),
          signal: controller.signal,
        },
      )

      if (res.status === 401) { keycloak.login(); return }
      if (!res.ok || !res.body) {
        throw new Error(`Chat request failed (${res.status})`)
      }

      const reader  = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      // SSE frames are separated by a blank line ("\n\n").
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let boundary: number
        while ((boundary = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, boundary)
          buffer = buffer.slice(boundary + 2)
          dispatchFrame(frame, cb)
        }
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        cb.onError(err as Error)
      }
    }
  }

  void run()
  return controller
}

function dispatchFrame(frame: string, cb: StreamCallbacks) {
  let eventName = 'message'
  const dataLines: string[] = []

  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      // Spring's SSE writer emits "data:" with NO trailing space, so we take the
      // payload verbatim (slice off exactly "data:") to preserve LLM token
      // whitespace — stripping a leading space here would drop the spaces that
      // separate streamed words.
      dataLines.push(line.slice(5))
    }
    // ':' comment lines and other fields are ignored.
  }

  const data = dataLines.join('\n')
  if (eventName === 'done') {
    try {
      cb.onDone(JSON.parse(data) as StreamDoneEvent)
    } catch {
      cb.onError(new Error('Malformed stream completion event'))
    }
  } else if (data.length > 0) {
    cb.onToken(data)
  }
}
