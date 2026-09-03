import { clsx } from 'clsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  page:       number        // 0-indexed
  totalPages: number
  onPage:     (p: number) => void
}

export function Pagination({ page, totalPages, onPage }: PaginationProps) {
  if (totalPages <= 1) return null

  const pages: (number | '...')[] = []
  if (totalPages <= 7) {
    for (let i = 0; i < totalPages; i++) pages.push(i)
  } else {
    pages.push(0)
    if (page > 2) pages.push('...')
    for (let i = Math.max(1, page - 1); i <= Math.min(totalPages - 2, page + 1); i++) pages.push(i)
    if (page < totalPages - 3) pages.push('...')
    pages.push(totalPages - 1)
  }

  const btn = (
    active: boolean,
    disabled: boolean,
    onClick: () => void,
    children: React.ReactNode,
    label?: string,
  ) => (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={clsx(
        'inline-flex h-8 min-w-[2rem] items-center justify-center rounded px-2 text-body transition-all duration-150',
        'focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        active
          ? 'bg-teal/15 text-teal font-semibold ring-1 ring-inset ring-teal/40'
          : 'text-muted hover:bg-slate-lighter hover:text-fg',
      )}
    >
      {children}
    </button>
  )

  return (
    <nav aria-label="Pagination" className="flex items-center gap-1">
      {btn(false, page === 0, () => onPage(page - 1), <ChevronLeft size={14} />, 'Previous page')}
      {pages.map((p, i) =>
        p === '...'
          ? <span key={`ellipsis-${i}`} className="px-1 text-faint text-body">…</span>
          : btn(p === page, false, () => onPage(p), p + 1, `Page ${p + 1}`),
      )}
      {btn(false, page === totalPages - 1, () => onPage(page + 1), <ChevronRight size={14} />, 'Next page')}
    </nav>
  )
}
