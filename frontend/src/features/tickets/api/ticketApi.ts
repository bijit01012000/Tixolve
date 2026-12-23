import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../../shared/lib/axios'

// ── Types ─────────────────────────────────────────────────────────────────────

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'ESCALATED'
export type Priority     = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'

export interface Ticket {
  id:            string
  subject:       string
  description:   string
  status:        TicketStatus
  priority:      Priority
  creatorId:     string
  assigneeId:    string | null
  tenantId:      string
  conversationId:string | null
  createdAt:     string
  updatedAt:     string
  version:       number
}

export interface TicketEvent {
  id:         string
  eventType:  'CREATED' | 'ESCALATED_FROM_CHAT' | 'ASSIGNED' | 'STATUS_CHANGED'
  changedBy:  string
  oldValue:   string | null
  newValue:   string | null
  occurredAt: string
}

export interface TicketPage {
  content:          Ticket[]
  page:             number
  size:             number
  totalElements:    number
  totalPages:       number
}

export interface CreateTicketRequest {
  subject:     string
  description: string
  priority:    Priority
}

export interface UpdateStatusRequest {
  newStatus: TicketStatus
}

export interface AssignRequest {
  assigneeId: string
}

// ── Query keys ────────────────────────────────────────────────────────────────

export const ticketKeys = {
  all:    () => ['tickets'] as const,
  list:   (params: object) => ['tickets', 'list', params] as const,
  detail: (id: string)     => ['tickets', 'detail', id]  as const,
  events: (id: string)     => ['tickets', 'events', id]  as const,
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

interface TicketListParams {
  page?:   number
  size?:   number
  status?: TicketStatus | ''
}

export function useTickets(params: TicketListParams = {}) {
  const { page = 0, size = 20, status } = params
  return useQuery({
    queryKey: ticketKeys.list({ page, size, status }),
    queryFn: async (): Promise<TicketPage> => {
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      if (status) query.set('status', status)
      const res = await api.get(`/api/tickets?${query}`)
      return res.data
    },
  })
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: async (): Promise<Ticket> => {
      const res = await api.get(`/api/tickets/${id}`)
      return res.data
    },
    enabled: !!id,
  })
}

export function useTicketEvents(id: string) {
  return useQuery({
    queryKey: ticketKeys.events(id),
    queryFn:  async (): Promise<TicketEvent[]> => (await api.get(`/api/tickets/${id}/events`)).data,
    enabled:  !!id,
  })
}

export function useCreateTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateTicketRequest): Promise<Ticket> => {
      const res = await api.post('/api/tickets', data)
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ticketKeys.all() })
      toast.success('Ticket created successfully')
    },
    onError: () => {
      toast.error('Failed to create ticket. Please try again.')
    },
  })
}

export function useUpdateTicketStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, newStatus }: { id: string; newStatus: TicketStatus }): Promise<Ticket> => {
      const res = await api.patch(`/api/tickets/${id}/status`, { newStatus })
      return res.data
    },
    onSuccess: (ticket) => {
      qc.setQueryData(ticketKeys.detail(ticket.id), ticket)
      qc.invalidateQueries({ queryKey: ticketKeys.all() })
      toast.success('Status updated')
    },
    onError: () => {
      toast.error('Failed to update status.')
    },
  })
}

export function useAssignTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, assigneeId }: { id: string; assigneeId: string }): Promise<Ticket> => {
      const res = await api.post(`/api/tickets/${id}/assign`, { assigneeId })
      return res.data
    },
    onSuccess: (ticket) => {
      qc.setQueryData(ticketKeys.detail(ticket.id), ticket)
      qc.invalidateQueries({ queryKey: ticketKeys.all() })
      toast.success('Ticket assigned')
    },
    onError: () => {
      toast.error('Failed to assign ticket.')
    },
  })
}
