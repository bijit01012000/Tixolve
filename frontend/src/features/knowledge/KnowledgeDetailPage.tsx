import { useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { ArrowLeft, FileText, Trash2, AlertTriangle } from 'lucide-react'
import {
  Button, Skeleton, SkeletonText, ErrorState, Modal, Avatar,
} from '../../shared/ui'
import { DocumentStatusBadge } from './DocumentStatusBadge'
import { formatBytes } from './KnowledgePage'
import { useDocument, useDeleteDocument } from './api/knowledgeApi'
import { useAuth } from '../auth/AuthProvider'

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-slate-lighter py-3 last:border-0 sm:flex-row sm:items-center sm:gap-4">
      <span className="w-28 flex-shrink-0 text-caption font-medium text-slate">{label}</span>
      <span className="text-body text-ink">{children}</span>
    </div>
  )
}

export function KnowledgeDetailPage() {
  const { documentId } = useParams<{ documentId: string }>()
  const { isAdmin } = useAuth()
  const navigate = useNavigate()
  const [deleteOpen, setDeleteOpen] = useState(false)

  const { data: doc, isLoading, isError, refetch, error } = useDocument(documentId ?? '')
  const deleteDocument = useDeleteDocument()

  async function confirmDelete() {
    if (!doc) return
    await deleteDocument.mutateAsync(doc.id)
    setDeleteOpen(false)
    navigate('/knowledge')
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6" aria-busy="true">
        <Skeleton className="mb-5 h-4 w-32 rounded" />
        <Skeleton className="mb-4 h-8 w-2/3 rounded" />
        <SkeletonText lines={5} />
      </div>
    )
  }

  if (isError) {
    const status = (error as { response?: { status: number } })?.response?.status
    if (status === 404) {
      return (
        <div className="flex flex-col items-center gap-4 px-6 py-24 text-center">
          <p className="font-mono text-display text-slate-lighter">404</p>
          <p className="text-subheading text-ink">Document not found</p>
          <Link to="/knowledge">
            <Button variant="secondary" size="sm"><ArrowLeft size={14} /> Back to knowledge base</Button>
          </Link>
        </div>
      )
    }
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <ErrorState message="Failed to load this document." onRetry={refetch} />
      </div>
    )
  }

  if (!doc) return null

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 animate-fade-in">
      <Link
        to="/knowledge"
        className="mb-5 inline-flex items-center gap-1.5 rounded text-caption text-slate hover:text-ink focus-visible:ring-2 focus-visible:ring-teal"
      >
        <ArrowLeft size={13} aria-hidden="true" />
        Knowledge base
      </Link>

      <div className="mb-6 flex items-start gap-4">
        <span className="rounded-lg bg-teal/10 p-3">
          <FileText size={22} className="text-teal" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-heading text-ink">{doc.filename}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <DocumentStatusBadge status={doc.status} />
            <span className="font-mono text-caption text-slate">{formatBytes(doc.fileSize)}</span>
          </div>
        </div>
        {isAdmin && (
          <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={13} aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>

      {doc.status === 'FAILED' && doc.errorMessage && (
        <div className="mb-6 flex items-start gap-2 rounded-lg border border-error/30 bg-error-light px-4 py-3">
          <AlertTriangle size={15} className="mt-0.5 flex-shrink-0 text-error" aria-hidden="true" />
          <div>
            <p className="text-caption font-medium text-error-dark">Ingestion failed</p>
            <p className="mt-0.5 font-mono text-caption text-error-dark">{doc.errorMessage}</p>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-slate-lighter bg-white p-5">
        <h2 className="mb-1 text-caption font-medium uppercase tracking-wide text-slate">Details</h2>
        <MetaRow label="Status"><DocumentStatusBadge status={doc.status} /></MetaRow>
        <MetaRow label="Chunks">
          <span className="font-mono text-data">
            {doc.status === 'COMPLETED' ? `${doc.chunkCount} embedded` : '—'}
          </span>
        </MetaRow>
        <MetaRow label="Type"><span className="font-mono text-data text-slate">{doc.contentType}</span></MetaRow>
        <MetaRow label="Uploaded by">
          <div className="flex items-center gap-2">
            <Avatar name={doc.uploadedBy.slice(0, 8)} size="sm" />
            <span className="font-mono text-data">{doc.uploadedBy.slice(0, 8)}</span>
          </div>
        </MetaRow>
        <MetaRow label="Uploaded">
          <span className="font-mono text-data">{format(parseISO(doc.createdAt), 'MMM d, yyyy HH:mm')}</span>
        </MetaRow>
        <MetaRow label="Document ID">
          <span className="font-mono text-data text-slate">{doc.id}</span>
        </MetaRow>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete document"
        description="This removes the document and all its embedded chunks. AI answers will no longer cite it."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={deleteDocument.isPending} onClick={confirmDelete}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-body text-ink">
          Delete <span className="font-medium">{doc.filename}</span>?
        </p>
      </Modal>
    </div>
  )
}
