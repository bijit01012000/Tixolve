import { useState } from 'react'
import { FileText } from 'lucide-react'
import { clsx } from 'clsx'
import type { CitationRef } from './api/chatApi'

/**
 * Numbered inline citation chip — the platform's signature element (CLAUDE.md §10).
 * Renders as a small monospace "[n]" superscript-style chip inside the assistant
 * message. Clicking it expands a popover showing which source document the answer
 * was grounded in. Deliberately gets the extra polish (motion, focus ring, source
 * metadata) called out in the design tokens.
 */
export function CitationChip({ index, citation }: { index: number; citation: CitationRef }) {
  const [open, setOpen] = useState(false)

  return (
    <span className="relative inline-block align-baseline">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        aria-label={`Source ${index}: ${citation.filename}`}
        className={clsx(
          'mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-sm px-1',
          'font-mono text-[10px] font-medium leading-none align-super',
          'transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal',
          open
            ? 'bg-teal text-white'
            : 'bg-teal/10 text-teal hover:bg-teal/20',
        )}
      >
        {index}
      </button>

      {open && (
        <span
          role="tooltip"
          className={clsx(
            'absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2',
            'w-64 rounded-md border border-slate-lighter bg-white p-3 shadow-modal',
            'animate-scale-in text-left',
          )}
        >
          <span className="mb-1.5 flex items-center gap-1.5">
            <FileText size={12} className="flex-shrink-0 text-teal" aria-hidden="true" />
            <span className="truncate font-mono text-caption font-medium text-ink">
              {citation.filename}
            </span>
          </span>
          <span className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate">
            <span>Chunk #{citation.chunkIndex}</span>
            <span className="truncate">doc {citation.documentId.slice(0, 8)}</span>
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * Renders assistant message text followed by its citation chips. The LLM is
 * prompted to reference sources as [Source N]; we surface those as an ordered
 * strip of chips beneath the message so every claim is traceable to a document.
 */
export function CitationStrip({ citations }: { citations: CitationRef[] }) {
  if (citations.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-slate-lighter/60 pt-2">
      <span className="mr-0.5 text-[10px] font-mono uppercase tracking-wide text-slate">
        Sources
      </span>
      {citations.map((c, i) => (
        <CitationChip key={c.chunkId} index={i + 1} citation={c} />
      ))}
    </div>
  )
}
