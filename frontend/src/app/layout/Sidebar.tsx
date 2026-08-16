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
        'group flex items-center gap-3 rounded px-3 py-2 text-body transition-all duration-150',
        'focus-visible:ring-2 focus-visible:ring-teal focus-visible:outline-none',
        isActive
          ? 'bg-teal/10 text-teal font-medium'
          : 'text-slate-light hover:bg-white/5 hover:text-white',
        collapsed && 'justify-center px-2',
      )}
    >
      <item.icon
        size={18}
        className={clsx(
          'flex-shrink-0 transition-colors',
          isActive ? 'text-teal' : 'text-slate group-hover:text-white',
        )}
        aria-hidden="true"
      />
      {!collapsed && (
        <span className="truncate">{item.label}</span>
      )}
      {!collapsed && item.adminOnly && (
        <span className="ml-auto text-[10px] font-mono bg-amber/20 text-amber px-1.5 py-0.5 rounded">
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
        'flex flex-col bg-ink border-r border-white/10 transition-all duration-200',
        'h-screen sticky top-0',
        collapsed ? 'w-sidebar-icon' : 'w-sidebar',
      )}
    >
      {/* Logo */}
      <div className={clsx(
        'flex items-center gap-2.5 border-b border-white/10 px-4 py-4 flex-shrink-0',
        collapsed && 'justify-center px-2',
      )}>
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded bg-teal">
          <Zap size={16} className="text-white" aria-hidden="true" />
        </div>
        {!collapsed && (
          <span className="font-sans font-bold text-white text-subheading tracking-tight">
            Tixolve
          </span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 flex flex-col gap-0.5" aria-label="Main navigation">
        {/* Group divider label */}
        {!collapsed && (
          <p className="px-3 pt-1 pb-2 text-[10px] font-mono font-medium uppercase tracking-widest text-slate">
            Navigation
          </p>
        )}
        {visibleItems.slice(0, -1).map((item) => (
          <NavButton key={item.to} item={item} collapsed={collapsed} />
        ))}

        {/* Settings at bottom */}
        <div className="mt-auto pt-4 border-t border-white/10">
          <NavButton item={NAV_ITEMS[NAV_ITEMS.length - 1]} collapsed={collapsed} />
        </div>
      </nav>

      {/* User footer */}
      <div className={clsx(
        'border-t border-white/10 p-3 flex-shrink-0',
        collapsed ? 'flex flex-col items-center gap-2' : 'flex items-center gap-3',
      )}>
        {!collapsed && (
          <>
            <div className="flex-1 min-w-0">
              <p className="text-caption font-medium text-white truncate">{user?.name}</p>
              <p className="text-[10px] text-slate truncate font-mono">{user?.role?.replace('ROLE_', '')}</p>
            </div>
            <button
              onClick={logout}
              className="flex-shrink-0 rounded p-1.5 text-slate hover:text-white hover:bg-white/10 transition-colors focus-visible:ring-2 focus-visible:ring-teal"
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
            className="rounded p-1.5 text-slate hover:text-white hover:bg-white/10 transition-colors focus-visible:ring-2 focus-visible:ring-teal"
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
