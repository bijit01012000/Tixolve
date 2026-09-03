import { NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Ticket, BookOpen, MessageSquare,
  Bell, Settings, Cpu, LogOut, Zap,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useAuth } from '../../features/auth/AuthProvider'

interface NavItem {
  to:       string
  label:    string
  icon:     React.ElementType
  adminOnly?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/',              label: 'Dashboard',    icon: LayoutDashboard },
  { to: '/tickets',       label: 'Tickets',      icon: Ticket          },
  { to: '/knowledge',     label: 'Knowledge',    icon: BookOpen        },
  { to: '/chat',          label: 'AI Chat',      icon: MessageSquare   },
  { to: '/notifications', label: 'Notifications',icon: Bell            },
  { to: '/architecture',  label: 'Architecture', icon: Cpu, adminOnly: true },
  { to: '/settings',      label: 'Settings',     icon: Settings        },
]

interface SidebarProps {
  collapsed: boolean
}

function NavButton({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const location = useLocation()
  const isActive = item.to === '/'
    ? location.pathname === '/'
    : location.pathname.startsWith(item.to)

  return (
    <NavLink
      to={item.to}
      title={collapsed ? item.label : undefined}
      className={clsx(
        'group relative flex items-center gap-3 rounded px-3 py-2 text-body transition-all duration-150',
        'focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none',
        isActive
          ? 'bg-teal-ghost text-teal font-medium'
          : 'text-muted hover:bg-slate-lighter hover:text-fg',
        collapsed && 'justify-center px-2',
      )}
    >
      {/* Active indicator — a slim glowing bar on the left edge */}
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-teal shadow-glow"
        />
      )}
      <item.icon
        size={18}
        className={clsx(
          'flex-shrink-0 transition-colors',
          isActive ? 'text-teal' : 'text-faint group-hover:text-fg',
        )}
        aria-hidden="true"
      />
      {!collapsed && (
        <span className="truncate">{item.label}</span>
      )}
      {!collapsed && item.adminOnly && (
        <span className="ml-auto text-[10px] font-mono bg-amber-ghost text-amber px-1.5 py-0.5 rounded ring-1 ring-inset ring-amber/25">
          ADMIN
        </span>
      )}
    </NavLink>
  )
}

export function Sidebar({ collapsed }: SidebarProps) {
  const { user, isAdmin, logout } = useAuth()
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin)

  return (
    <aside
      className={clsx(
        'flex flex-col bg-ink border-r border-hairline transition-all duration-200',
        'h-screen sticky top-0',
        collapsed ? 'w-sidebar-icon' : 'w-sidebar',
      )}
    >
      {/* Logo */}
      <div className={clsx(
        'flex items-center gap-2.5 border-b border-hairline px-4 py-4 flex-shrink-0',
        collapsed && 'justify-center px-2',
      )}>
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded bg-gradient-to-br from-teal to-teal-dark shadow-glow">
          <Zap size={16} className="text-[#07181A]" aria-hidden="true" />
        </div>
        {!collapsed && (
          <span className="font-sans font-bold text-fg text-subheading tracking-tight">
            Tixolve
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 flex flex-col gap-0.5" aria-label="Main navigation">
        {!collapsed && (
          <p className="px-3 pt-1 pb-2 text-[10px] font-mono font-medium uppercase tracking-widest text-faint">
            Navigation
          </p>
        )}
        {visibleItems.slice(0, -1).map((item) => (
          <NavButton key={item.to} item={item} collapsed={collapsed} />
        ))}

        {/* Settings pinned to bottom */}
        <div className="mt-auto pt-4 border-t border-hairline">
          <NavButton item={NAV_ITEMS[NAV_ITEMS.length - 1]} collapsed={collapsed} />
        </div>
      </nav>

      {/* User footer */}
      <div className={clsx(
        'border-t border-hairline p-3 flex-shrink-0',
        collapsed ? 'flex flex-col items-center gap-2' : 'flex items-center gap-3',
      )}>
        {!collapsed && (
          <>
            <div className="flex-1 min-w-0">
              <p className="text-caption font-medium text-fg truncate">{user?.name}</p>
              <p className="text-[10px] text-faint truncate font-mono uppercase">{user?.role?.replace('ROLE_', '')}</p>
            </div>
            <button
              onClick={logout}
              className="flex-shrink-0 rounded p-1.5 text-faint hover:text-error hover:bg-error-light transition-colors focus-visible:ring-2 focus-visible:ring-teal"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={15} aria-hidden="true" />
            </button>
          </>
        )}
        {collapsed && (
          <button
            onClick={logout}
            className="rounded p-1.5 text-faint hover:text-error hover:bg-error-light transition-colors focus-visible:ring-2 focus-visible:ring-teal"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </aside>
  )
}
