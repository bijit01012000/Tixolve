import { useMemo } from 'react'
import Markdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { CitationChip } from './CitationChip'
import type { CitationRef } from './api/chatApi'

// The model cites as [Source 1], [Source 1, Source 3] or [Source 1, 3].
const CITATION = /\[\s*Sources?\s+\d+(?:\s*(?:,|and|&)\s*(?:Sources?\s+)?\d+)*\s*\]/gi

/** Rewrites each citation as a link to "#cite-N", which `components.a` turns into a chip. */
function linkCitations(text: string) {
  return text.replace(CITATION, (m) => (m.match(/\d+/g) ?? []).map((n) => `[${n}](#cite-${n})`).join(''))
}

/** The assistant's Markdown answer with citation chips placed where the sources are used. */
export function AnswerText({ content, citations }: { content: string; citations: CitationRef[] }) {
  const components = useMemo<Components>(() => ({
    a: ({ href, children }) => {
      const cited = href?.match(/^#cite-(\d+)$/)
      if (cited) {
        const n = Number(cited[1])
        const citation = citations[n - 1]
        // While streaming, the source list has not arrived yet, so show the bare number.
        return citation
          ? <CitationChip index={n} citation={citation} />
          : <span className="mx-0.5 font-mono text-[11px] text-teal">[{n}]</span>
      }
      return <a href={href} target="_blank" rel="noreferrer" className="text-teal underline hover:text-teal-light">{children}</a>
    },
    p:      ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
    ul:     ({ children }) => <ul className="mb-3 flex list-disc flex-col gap-1 pl-5 marker:text-teal last:mb-0">{children}</ul>,
    ol:     ({ children }) => <ol className="mb-3 flex list-decimal flex-col gap-1 pl-5 marker:text-teal last:mb-0">{children}</ol>,
    strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>,
    h1:     ({ children }) => <p className="mb-2 text-subheading">{children}</p>,
    h2:     ({ children }) => <p className="mb-2 text-subheading">{children}</p>,
    h3:     ({ children }) => <p className="mb-2 font-semibold">{children}</p>,
    pre:    ({ children }) => <pre className="mb-3 overflow-x-auto rounded border border-hairline bg-ink p-3 font-mono text-data">{children}</pre>,
    code:   ({ children }) => <code className="rounded-sm bg-white/5 px-1 font-mono text-data">{children}</code>,
    table:  ({ children }) => <div className="mb-3 overflow-x-auto"><table className="w-full text-left text-body">{children}</table></div>,
    th:     ({ children }) => <th className="border-b border-hairline px-2 py-1.5 font-medium text-muted">{children}</th>,
    td:     ({ children }) => <td className="border-b border-hairline px-2 py-1.5">{children}</td>,
  }), [citations])

  return (
    <div className="break-words text-[15px] leading-relaxed text-fg">
      <Markdown remarkPlugins={[remarkGfm]} components={components}>{linkCitations(content)}</Markdown>
    </div>
  )
}
