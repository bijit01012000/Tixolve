import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { BookOpen, FileText, Trash2, ExternalLink } from 'lucide-react'
import {
  Button, SkeletonRow, EmptyState, ErrorState, Pagination, Modal,
} from '../../shared/ui'
import { DocumentStatusBadge } from './DocumentStatusBadge'
import { UploadDropzone } from './UploadDropzone'
import { useDocuments, useDeleteDocument, type Document } from './api/knowledgeApi'
import { useAuth } from '../auth/AuthProvider'

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function KnowledgePage() {
  const { isAdmin } = useAuth()
  const [page, setPage] = useState(0)
  const [toDelete, setToDelete] = useState<Document | null>(null)

  const { data, isLoading, isError, refetch } = useDocuments({ page, size: 20 })
  const deleteDocument = useDeleteDocument()
  const documents = data?.content ?? []

  function confirmDelete() {
    if (!toDelete) return
    deleteDocument.mutate(toDelete.id, {
      onSuccess: () => {
        setToDelete(null)
        // Deleting the last row of a later page would leave an empty page behind.
        if (documents.length === 1 && page > 0) setPage(page - 1)
      },
    })
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col px-4 py-6 sm:px-6">
      {/* Upload (admin only) */}
      {isAdmin && (
        <div className="mb-6">
          <UploadDropzone />
        </div>
      )}

      <div className="mb-3 flex items-center justify-between">
        <p className="text-caption text-slate">
          {data ? `${data.totalElements} document${data.totalElements !== 1 ? 's' : ''}` : ' '}
        </p>
      </div>

      <div className="rounded-lg border border-hairline bg-surface">
        {isLoading && (
          <div aria-busy="true" aria-label="Loading documents">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)}
          </div>
        )}

        {isError && (
          <ErrorState message="We couldn't load your documents." onRetry={refetch} />
        )}

        {!isLoading && !isError && documents.length === 0 && (
          <EmptyState
            icon={BookOpen}
            heading="No documents yet"
            body={isAdmin
              ? 'Upload a PDF above to add it to the knowledge base. Once ingested, its content becomes searchable in AI chat.'
              : 'No documents have been added to the knowledge base yet.'}
          />
        )}

        {!isLoading && !isError && documents.length > 0 && (
          <>
            {/* Desktop header */}
            <div className="hidden grid-cols-[1fr_120px_90px_140px_40px] gap-4 border-b border-hairline px-5 py-2.5 sm:grid">
              {['Document', 'Status', 'Chunks', 'Uploaded', ''].map((h, i) => (
                <span key={i} className="text-caption font-medium text-slate">{h}</span>
              ))}
            </div>

            {documents.map((doc) => (
              <div
                key={doc.id}
                className="grid grid-cols-1 gap-3 border-b border-hairline px-5 py-3 last:border-0 sm:grid-cols-[1fr_120px_90px_140px_40px] sm:items-center sm:gap-4"
              >
                <Link
                  to={`/knowledge/${doc.id}`}
                  className="group flex min-w-0 items-center gap-2.5 focus-visible:outline-none"
                >
                  <FileText size={16} className="flex-shrink-0 text-slate" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-body font-medium text-fg group-hover:text-teal">
                      {doc.filename}
                    </span>
                    <span className="font-mono text-[10px] text-slate">{formatBytes(doc.fileSize)}</span>
                  </span>
                </Link>

                <span className="flex items-center gap-2 sm:block">
                  <DocumentStatusBadge status={doc.status} />
                </span>

                <span className="font-mono text-data text-slate">
                  {doc.status === 'COMPLETED' ? doc.chunkCount : '—'}
                  <span className="sm:hidden"> chunks</span>
                </span>

                <span className="font-mono text-caption text-slate">
                  {format(parseISO(doc.createdAt), 'MMM d, yyyy')}
                </span>

                <span className="flex items-center justify-end gap-1">
                  <Link
                    to={`/knowledge/${doc.id}`}
                    className="rounded p-1 text-slate hover:bg-slate-lighter hover:text-fg"
                    aria-label={`Open ${doc.filename}`}
                  >
                    <ExternalLink size={14} aria-hidden="true" />
                  </Link>
                  {isAdmin && (
                    <button
                      onClick={() => setToDelete(doc)}
                      className="rounded p-1 text-slate hover:bg-error-light hover:text-error"
                      aria-label={`Delete ${doc.filename}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            ))}
          </>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex justify-center pt-4">
          <Pagination page={page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}

      {/* Delete confirmation */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete document"
        description="This removes the document and all its embedded chunks from the knowledge base. AI answers will no longer cite it."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setToDelete(null)}>Cancel</Button>
            <Button variant="danger" size="sm" loading={deleteDocument.isPending} onClick={confirmDelete}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-body text-fg">
          Delete <span className="font-medium">{toDelete?.filename}</span>?
        </p>
      </Modal>
    </div>
  )
}
