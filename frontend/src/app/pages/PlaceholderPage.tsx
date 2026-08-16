import { BookOpen, MessageSquare, Bell, Settings, Construction } from 'lucide-react'

const PAGE_CONFIG = {
  knowledge:     { icon: BookOpen,       title: 'Knowledge Base',    description: 'Upload PDFs, manage ingestion, and search your company knowledge base.', color: 'text-teal bg-teal/10' },
  chat:          { icon: MessageSquare,  title: 'AI Chat',           description: 'Ask questions and get cited answers from your company documents. Auto-escalates to a ticket when confidence is low.', color: 'text-success bg-success/10' },
  notifications: { icon: Bell,           title: 'Notifications',     description: 'Real-time in-app notifications for ticket status changes, assignments, and AI escalations.', color: 'text-amber bg-amber/10' },
  settings:      { icon: Settings,       title: 'Settings',          description: 'Manage your profile, notification preferences, and tenant configuration.', color: 'text-slate bg-slate-lighter' },
}

interface Props {
  page:  keyof typeof PAGE_CONFIG
  phase: number
}

export function PlaceholderPage({ page, phase }: Props) {
  const { icon: Icon, title, description, color } = PAGE_CONFIG[page]

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center gap-6 animate-fade-in">
      <div className={`rounded-xl p-5 ${color}`}>
        <Icon size={32} aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2 max-w-sm">
        <h1 className="text-heading text-ink">{title}</h1>
        <p className="text-body text-slate">{description}</p>
      </div>
      <div className="flex items-center gap-2 rounded-full border border-slate-lighter bg-paper px-4 py-2">
        <Construction size={14} className="text-slate" aria-hidden="true" />
        <span className="text-caption font-mono text-slate">Coming in Phase {phase}</span>
      </div>
    </div>
  )
}
