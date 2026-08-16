import { useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'
import { clsx } from 'clsx'
import { Spinner } from '../../shared/ui'
import { useUploadDocument } from './api/knowledgeApi'

const MAX_BYTES = 25 * 1024 * 1024 // 25 MB — mirrors knowledge-service upload limit

/**
 * PDF upload dropzone (admin only). Accepts a single PDF via click or drag-drop,
 * validates type/size client-side, then hands off to the async ingestion pipeline.
 */
export function UploadDropzone() {
  const upload = useUploadDocument()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  function validateAndUpload(file: File) {
    setLocalError(null)
    if (file.type !== 'application/pdf') {
      setLocalError('Only PDF files are supported.')
      return
    }
    if (file.size > MAX_BYTES) {
      setLocalError('File exceeds the 25 MB limit.')
      return
    }
    upload.mutate(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) validateAndUpload(file)
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        disabled={upload.isPending}
        className={clsx(
          'flex w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-8',
          'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal',
          dragging
            ? 'border-teal bg-teal/5'
            : 'border-slate-lighter bg-white hover:border-slate-light hover:bg-paper',
          upload.isPending && 'cursor-wait opacity-70',
        )}
      >
        {upload.isPending ? (
          <Spinner size="lg" className="text-teal" />
        ) : (
          <span className="rounded-lg bg-teal/10 p-3">
            <UploadCloud size={24} className="text-teal" aria-hidden="true" />
          </span>
        )}
        <span className="text-body font-medium text-ink">
          {upload.isPending ? 'Uploading…' : 'Drop a PDF here or click to browse'}
        </span>
        <span className="text-caption text-slate">PDF only · up to 25 MB</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) validateAndUpload(file)
          e.target.value = '' // allow re-uploading the same file
        }}
      />

      {localError && (
        <p className="mt-2 text-caption text-error" role="alert">{localError}</p>
      )}
    </div>
  )
}
