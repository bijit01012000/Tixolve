import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { ArrowUpRight, FileText } from 'lucide-react'
import { clsx } from 'clsx'
import type { CitationRef } from './api/chatApi'

const WIDTH = 320

/**
 * Numbered citation chip: the product's signature element (CLAUDE.md §10).
 * Opens a card with the passage the answer was grounded in. The card is a portal,
 * so the scrolling message list cannot clip it.
 */
export function CitationChip({ index, citation }: { index: number; citation: CitationRef }) {
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const cardRef   = useRef<HTMLDivElement>(null)

  function toggle() {
    if (pos) { setPos(null); return }
    const box  = buttonRef.current!.getBoundingClientRect()
    const left = Math.min(Math.max(12, box.left + box.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - 12)
    setPos(box.top > 280
      ? { left, bottom: window.innerHeight - box.top + 8 }
      : { left, top: box.bottom + 8 })
  }

  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const onPointer = (e: PointerEvent) => {
      const t = e.target as Node
      if (!cardRef.current?.contains(t) && !buttonRef.current?.contains(t)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); buttonRef.current?.focus() }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [pos])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={!!pos}
        aria-label={`Source ${index}: ${citation.filename}`}
        className={clsx(
          'mx-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-sm px-1 align-[2px]',
          'font-mono text-[11px] font-medium leading-none ring-1 ring-inset transition-colors duration-150',
          pos ? 'bg-teal text-[#07181A] ring-teal' : 'bg-teal-ghost text-teal-light ring-teal/30 hover:bg-teal/30',
        )}
      >
        {index}
      </button>

      {pos && createPortal(
        <div
          ref={cardRef}
          role="dialog"
          aria-label={`Source ${index}`}
          style={{ ...pos, width: WIDTH }}
          className="fixed z-50 animate-scale-in overflow-hidden rounded-lg border border-hairline bg-raised shadow-modal"
        >
          <div className="flex items-center gap-2 border-b border-hairline px-4 py-2.5">
            <FileText size={14} className="flex-shrink-0 text-teal" aria-hidden="true" />
            <span className="truncate text-body font-medium text-fg">{citation.filename}</span>
          </div>
          {citation.snippet && (
            <blockquote className="max-h-40 overflow-y-auto border-l-2 border-teal/60 mx-4 my-3 pl-3 text-body text-muted">
              {citation.snippet}
            </blockquote>
          )}
          <div className="flex items-center justify-between px-4 pb-3 pt-1 text-caption">
            <span className="font-mono text-faint">Passage {citation.chunkIndex + 1}</span>
            <Link
              to={`/knowledge/${citation.documentId}`}
              className="inline-flex items-center gap-0.5 rounded font-medium text-teal hover:text-teal-light"
            >
              Open document <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
