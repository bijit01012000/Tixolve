import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { BottomNav } from './BottomNav'
import { Toaster } from 'sonner'

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    setMatches(mq.matches)
    const listener = (e: MediaQueryListEvent) => setMatches(e.matches)
    mq.addEventListener('change', listener)
    return () => mq.removeEventListener('change', listener)
  }, [query])
  return matches
}

export function AppShell() {
  const isTablet  = useMediaQuery('(min-width: 600px)')
  const isDesktop = useMediaQuery('(min-width: 960px)')

  // Auto-collapse on tablet, auto-expand on desktop
  const [collapsed, setCollapsed] = useState(!isDesktop)

  useEffect(() => {
    setCollapsed(!isDesktop)
  }, [isDesktop])

  return (
    <div className="flex h-screen overflow-hidden app-backdrop">
      {/* Sidebar — hidden on mobile, icon-collapsed on tablet, full on desktop */}
      {isTablet && (
        <Sidebar collapsed={collapsed} />
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <TopBar onMenuClick={() => setCollapsed((c) => !c)} sidebarCollapsed={collapsed} showMenu={isTablet} />

        <main
          id="main-content"
          className="flex-1 overflow-y-auto pb-bottomnav sm:pb-0"
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      {!isTablet && <BottomNav />}

      {/* Global toast provider */}
      <Toaster
        position="bottom-right"
        theme="dark"
        toastOptions={{
          classNames: {
            toast:       'font-sans text-body bg-surface border border-hairline shadow-pop rounded-md',
            title:       'text-fg font-medium',
            description: 'text-muted text-caption',
            success:     '!border-success/30',
            error:       '!border-error/30',
          },
          duration: 4000,
        }}
      />
    </div>
  )
}
