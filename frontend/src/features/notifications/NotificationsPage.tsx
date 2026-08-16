import { Link } from 'react-router-dom'
import { formatDistanceToNow, parseISO } from 'date-fns'
import { Bell, Ticket, RefreshCw, CheckCheck, Wifi, WifiOff } from 'lucide-react'
import { clsx } from 'clsx'
import { Button, EmptyState } from '../../shared/ui'
import { useNotifications } from './NotificationsProvider'
import type { NotificationType } from './api/notificationClient'

const typeConfig: Record<NotificationType, { icon: typeof Ticket; label: string }> = {
  TICKET_CREATED:        { icon: Ticket,   label: 'New ticket' },
  TICKET_STATUS_CHANGED: { icon: RefreshCw, label: 'Status changed' },
}

export function NotificationsPage() {
  const { notifications, unreadCount, connected, markAllRead, markRead } = useNotifications()

  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col px-4 py-6 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <span
          className={clsx(
            'inline-flex items-center gap-1.5 rounded px-2 py-1 text-caption font-mono',
            connected ? 'bg-success-light text-success-dark' : 'bg-slate-lighter text-slate',
          )}
          title={connected ? 'Live connection active' : 'Reconnecting…'}
        >
          {connected
            ? <><Wifi size={12} aria-hidden="true" /> Live</>
            : <><WifiOff size={12} aria-hidden="true" /> Offline</>}
        </span>

        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck size={14} aria-hidden="true" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto rounded-lg border border-slate-lighter bg-white">
        {notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            heading="No notifications"
            body="You'll see live updates here when tickets are created, assigned, or change status."
          />
        ) : (
          <ul className="divide-y divide-slate-lighter">
            {notifications.map((n) => {
              const cfg = typeConfig[n.type] ?? { icon: Bell, label: 'Notification' }
              const Icon = cfg.icon
              const body = (
                <div className="flex items-start gap-3 px-4 py-3">
                  <span className={clsx(
                    'mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full',
                    n.read ? 'bg-slate-lighter text-slate' : 'bg-teal/10 text-teal',
                  )}>
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wide text-slate">
                        {cfg.label}
                      </span>
                      {!n.read && (
                        <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-label="Unread" />
                      )}
                      <span className="ml-auto font-mono text-[10px] text-slate">
                        {formatDistanceToNow(parseISO(n.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className={clsx('mt-0.5 text-body', n.read ? 'text-slate' : 'text-ink')}>
                      {n.message}
                    </p>
                  </div>
                </div>
              )

              // TICKET_* notifications deep-link to the related ticket.
              return (
                <li key={n.id}>
                  {n.relatedEntityId ? (
                    <Link
                      to={`/tickets/${n.relatedEntityId}`}
                      onClick={() => markRead(n.id)}
                      className="block transition-colors hover:bg-teal/5"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div>{body}</div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
