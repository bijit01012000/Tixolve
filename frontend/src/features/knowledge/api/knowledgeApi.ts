import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../../shared/lib/axios'

// ── Types ─────────────────────────────────────────────────────────────────────
// Mirror knowledge-service DocumentResponse / DocumentStatus.

export type DocumentStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

export interface Document {
  id:           string
  tenantId:     string
  filename:     string
  contentType:  string
  fileSize:     number
  status:       DocumentStatus
  chunkCount:   number
  errorMessage: string | null
  uploadedBy:   string
  createdAt:    string
  updatedAt:    string
}

export interface DocumentPage {
  content:       Document[]
  page:          number
  size:          number
  totalElements: number
  totalPages:    number
}

// ── Query keys ────────────────────────────────────────────────────────────────

export const knowledgeKeys = {
  all:    () => ['documents'] as const,
  list:   (params: object) => ['documents', 'list', params] as const,
  detail: (id: string)     => ['documents', 'detail', id] as const,
}

// ── Hooks ─────────────────────────────────────────────────────────────────────

interface DocumentListParams {
  page?: number
  size?: number
}

// Documents ingest asynchronously (upload → S3 → chunk/embed pipeline), so while
// any row is still PENDING/PROCESSING we poll to reflect status transitions live.
function hasPending(pages?: DocumentPage): boolean {
  return !!pages?.content.some((d) => d.status === 'PENDING' || d.status === 'PROCESSING')
}

export function useDocuments(params: DocumentListParams = {}) {
  const { page = 0, size = 20 } = params
  return useQuery({
    queryKey: knowledgeKeys.list({ page, size }),
    queryFn: async (): Promise<DocumentPage> => {
      const query = new URLSearchParams({ page: String(page), size: String(size) })
      const res = await api.get(`/api/knowledge/documents?${query}`)
      return res.data
    },
    refetchInterval: (query) => (hasPending(query.state.data as DocumentPage) ? 4000 : false),
  })
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: knowledgeKeys.detail(id),
    queryFn: async (): Promise<Document> => {
      const res = await api.get(`/api/knowledge/documents/${id}`)
      return res.data
    },
    enabled: !!id,
    refetchInterval: (query) => {
      const doc = query.state.data as Document | undefined
      return doc && (doc.status === 'PENDING' || doc.status === 'PROCESSING') ? 4000 : false
    },
  })
}

export function useUploadDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File): Promise<Document> => {
      const form = new FormData()
      form.append('file', file)
      const res = await api.post('/api/knowledge/documents', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180_000, // 25 MB on a slow connection takes far longer than the 15 s default
      })
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: knowledgeKeys.all() })
      toast.success('Document uploaded — ingestion started')
    },
    onError: (err: unknown) => {
      const status = (err as { response?: { status: number } })?.response?.status
      toast.error(status === 413
        ? 'File is too large to upload.'
        : status === 400
          ? 'That file is not a valid PDF.'
          : 'Upload failed. Please try again.')
    },
  })
}

export function useDeleteDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      await api.delete(`/api/knowledge/documents/${id}`)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: knowledgeKeys.all() })
      toast.success('Document deleted')
    },
    onError: () => {
      toast.error('Failed to delete document.')
    },
  })
}
