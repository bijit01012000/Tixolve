import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '../auth/AuthProvider'
import { popupsEnabled } from './preferences'
import { createNotificationClient, type NotificationMessage } from './api/notificationClient'

// notification-service exposes no REST API (CLAUDE.md §4) — notifications are
// pushed live over STOMP. We hold them in session state here; the durable record
// lives in notification_db and could back a read API as a future enhancement.
interface StoredNotification extends NotificationMessage {
  read: boolean
}

interface NotificationsContextValue {
  notifications: StoredNotification[]
  unreadCount:   number
  connected:     boolean
  markAllRead:   () => void
  markRead:      (id: string) => void
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

const MAX_STORED = 50 // cap session history so the list can't grow unbounded

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [notifications, setNotifications] = useState<StoredNotification[]>([])
  const [connected, setConnected] = useState(false)
  const clientRef = useRef<ReturnType<typeof createNotificationClient> | null>(null)

  useEffect(() => {
    const client = createNotificationClient(
      (msg) => {
        setNotifications((prev) => {
          if (prev.some((n) => n.id === msg.id)) return prev // de-dupe on reconnect
          return [{ ...msg, read: false }, ...prev].slice(0, MAX_STORED)
        })
        if (popupsEnabled()) toast(msg.message)
        // The event means a ticket changed, and possibly the chat it came from.
        qc.invalidateQueries({ queryKey: ['tickets'] })
        qc.invalidateQueries({ queryKey: ['conversations'] })
      },
      setConnected,
    )

    clientRef.current = client
    client.activate()

    return () => {
      void client.deactivate()
      clientRef.current = null
    }
  }, [user.id, qc])

  const markAllRead = () =>
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))

  const markRead = (id: string) =>
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))

  const value: NotificationsContextValue = {
    notifications,
    unreadCount: notifications.filter((n) => !n.read).length,
    connected,
    markAllRead,
    markRead,
  }

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  )
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext)
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationsProvider>')
  return ctx
}
