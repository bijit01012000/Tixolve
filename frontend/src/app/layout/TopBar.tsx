import { useLocation } from 'react-router-dom'
import { Menu, PanelLeftClose, Bell } from 'lucide-react'
import { clsx } from 'clsx'
import { useAuth } from '../../features/auth/AuthProvider'
import { Avatar } from '../../shared/ui'

const PAGE_TITLES: Record<string, string> = {
  '/':              'Dashboard',
  '/tickets':       'Tickets',
  '/knowledge':     'Knowledge Base',
  '/chat':          'AI Chat',
  '/notifications': 'Notifications',
  '/settings':      'Settings',
  '/architecture':  'Architecture',
}

function getTitle(pathname: string): string {
  if (pathname.startsWith('/tickets/')) return 'Ticket Detail'
  if (pathname.startsWith('/knowledge/')) return 'Document'
  if (pathname.startsWith('/chat/')) return 'Conversation'
  return PAGE_TITLES[pathname] ?? 'Tixolve'
}

interface TopBarProps {
  onMenuClick:      () => void
  sidebarCollapsed: boolean
}

export function TopBar({ onMenuClick, sidebarCollapsed }: TopBarProps) {
  const { pathname } = useLocation()
  const { user, isAdmin } = useAuth()

  return (
    <header className={clsx(
      'sticky top-0 z-30 h-topbar flex items-center justify-between',
      'border-b border-slate-lighter bg-paper/90 backdrop-blur-sm px-4 sm:px-6 gap-4',
    )}>
      {/* Left: menu + breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="rounded p-1.5 text-slate hover:text-ink hover:bg-slate-lighter transition-colors focus-visible:ring-2 focus-visible:ring-teal flex-shrink-0"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed
            ? <Menu size={18} aria-hidden="true" />
            : <PanelLeftClose size={18} aria-hidden="true" />
          }
        </button>
        <h1 className="text-subheading text-ink truncate">{getTitle(pathname)}</h1>
      </div>

      {/* Right: actions + user */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {pathname === '/architecture' && (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded border border-amber/30 bg-amber/10 px-2.5 py-1 text-caption font-mono font-medium text-amber">
            Admin View
          </span>
        )}
        <button
          className="relative rounded p-1.5 text-slate hover:text-ink hover:bg-slate-lighter transition-colors focus-visible:ring-2 focus-visible:ring-teal"
          aria-label="Notifications"
        >
          <Bell size={18} aria-hidden="true" />
          {/* Unread dot — will be dynamic in Phase 6 */}
          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
        </button>
        {user && (
          <div className="flex items-center gap-2 pl-1">
            <Avatar name={user.name} size="sm" />
            {isAdmin && (
              <span className="hidden md:block text-caption text-slate font-mono">
                {user.name}
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
