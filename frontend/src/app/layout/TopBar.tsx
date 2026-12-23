import { useLocation, Link } from 'react-router-dom'
import { Menu, PanelLeftClose, Bell } from 'lucide-react'
import { clsx } from 'clsx'
import { useAuth } from '../../features/auth/AuthProvider'
import { useNotifications } from '../../features/notifications/NotificationsProvider'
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
  showMenu:         boolean   // phones use the bottom nav, so there is no sidebar to toggle
}

export function TopBar({ onMenuClick, sidebarCollapsed, showMenu }: TopBarProps) {
  const { pathname } = useLocation()
  const { user } = useAuth()
  const { unreadCount } = useNotifications()

  return (
    <header className={clsx(
      'sticky top-0 z-30 h-topbar flex items-center justify-between',
      'border-b border-hairline bg-base/60 backdrop-blur-md px-4 sm:px-6 gap-4',
    )}>
      {/* Left: menu + page title */}
      <div className="flex items-center gap-3 min-w-0">
        {showMenu && <button
          onClick={onMenuClick}
          className="rounded p-1.5 text-muted hover:text-fg hover:bg-slate-lighter transition-colors focus-visible:ring-2 focus-visible:ring-teal flex-shrink-0"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed
            ? <Menu size={18} aria-hidden="true" />
            : <PanelLeftClose size={18} aria-hidden="true" />
          }
        </button>}
        <h1 className="text-subheading text-fg truncate">{getTitle(pathname)}</h1>
      </div>

      {/* Right: actions + user */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {pathname === '/architecture' && (
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded bg-amber-ghost px-2.5 py-1 text-caption font-mono font-medium text-amber ring-1 ring-inset ring-amber/25">
            Admin View
          </span>
        )}
        <Link
          to="/notifications"
          className="relative rounded p-1.5 text-muted hover:text-fg hover:bg-slate-lighter transition-colors focus-visible:ring-2 focus-visible:ring-teal"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        >
          <Bell size={18} aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber px-1 text-[9px] font-mono font-medium text-[#20130a] shadow-glow">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
        <Link
          to="/settings"
          className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-0.5 transition-colors hover:bg-slate-lighter md:pr-3"
          aria-label="Your profile and settings"
        >
          <Avatar name={user.name} size="sm" />
          <span className="hidden text-caption font-medium text-muted md:block">{user.name}</span>
        </Link>
      </div>
    </header>
  )
}
