import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon:        LucideIcon
  heading:     string
  body?:       string
  action?:     ReactNode
}

export function EmptyState({ icon: Icon, heading, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center px-6">
      <div className="rounded-xl bg-slate-lighter p-4">
        <Icon size={28} className="text-slate" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-subheading text-ink">{heading}</p>
        {body && <p className="text-body text-slate max-w-xs">{body}</p>}
      </div>
      {action}
    </div>
  )
}
