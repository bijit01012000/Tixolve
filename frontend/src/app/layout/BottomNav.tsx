import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, Ticket, MessageSquare, Bell, BookOpen } from 'lucide-react'
import { clsx } from 'clsx'

const ITEMS = [
  { to: '/',              label: 'Home',          icon: LayoutDashboard },
  { to: '/tickets',       label: 'Tickets',       icon: Ticket          },
  { to: '/chat',          label: 'Chat',          icon: MessageSquare   },
  { to: '/knowledge',     label: 'Knowledge',     icon: BookOpen        },
  { to: '/notifications', label: 'Alerts',        icon: Bell            },
]

export function BottomNav() {
  const { pathname } = useLocation()

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 flex h-bottomnav border-t border-hairline bg-ink/90 backdrop-blur-md sm:hidden"
    >
      {ITEMS.map(({ to, label, icon: Icon }) => {
        const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
        return (
          <NavLink
            key={to}
            to={to}
            className={clsx(
              'flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium',
              'transition-colors duration-150 focus-visible:bg-slate-lighter',
              active ? 'text-teal' : 'text-slate',
            )}
            aria-label={label}
          >
            <Icon
              size={20}
              className={clsx('transition-colors', active ? 'text-teal' : 'text-slate')}
              aria-hidden="true"
            />
            <span>{label}</span>
          </NavLink>
        )
      })}
    </nav>
  )
}
