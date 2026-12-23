import { useState } from 'react'
import { Bell, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { clsx } from 'clsx'
import { Avatar, Badge, Button } from '../../shared/ui'
import { useAuth } from '../auth/AuthProvider'
import { popupsEnabled, setPopupsEnabled } from '../notifications/preferences'

const ROLE_INFO = {
  ROLE_ADMIN: { label: 'Admin', can: ['Everything agents can do', 'Upload and delete knowledge base documents', 'View the system architecture'] },
  ROLE_AGENT: { label: 'Support agent', can: ['See every ticket in the workspace', 'Assign tickets and change their status', 'Read chats linked to escalated tickets'] },
  ROLE_USER:  { label: 'User', can: ['Ask the AI assistant', 'Create tickets and follow your own', 'Browse the knowledge base'] },
}

function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <section className="glow-top rounded-lg border border-hairline bg-surface/80 p-5 shadow-card">
      <h2 className="mb-4 flex items-center gap-2 text-subheading text-fg">
        <Icon size={16} className="text-teal" aria-hidden="true" /> {title}
      </h2>
      {children}
    </section>
  )
}

export function SettingsPage() {
  const { user, logout } = useAuth()
  const role = ROLE_INFO[user.role]
  const [popups, setPopups] = useState(popupsEnabled)

  function togglePopups() {
    setPopupsEnabled(!popups)
    setPopups(!popups)
  }

  return (
    <div className="mx-auto flex max-w-3xl animate-fade-in flex-col gap-5 px-4 py-6 sm:px-6">
      <Section icon={UserRound} title="Profile">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-subheading text-fg">{user.name}</p>
            <p className="truncate text-body text-muted">{user.email}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={logout}>
            <LogOut size={14} aria-hidden="true" /> Sign out
          </Button>
        </div>
        <p className="mt-4 border-t border-hairline pt-4 text-caption text-muted">
          Workspace <span className="font-mono text-fg">{user.tenantId}</span>. Your name, email and password are managed by your identity provider.
        </p>
      </Section>

      <Section icon={ShieldCheck} title="Access">
        <Badge variant="info">{role.label}</Badge>
        <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-body text-muted marker:text-teal">
          {role.can.map((item) => <li key={item}>{item}</li>)}
        </ul>
      </Section>

      <Section icon={Bell} title="Notifications">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p id="popups-label" className="text-body font-medium text-fg">Pop-up alerts</p>
            <p className="text-caption text-muted">
              Show a pop-up when a ticket is created or changes status. Alerts always appear in the notifications list.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={popups}
            aria-labelledby="popups-label"
            onClick={togglePopups}
            className={clsx(
              'relative h-6 w-11 flex-shrink-0 rounded-full transition-colors duration-150',
              popups ? 'bg-teal' : 'bg-slate-dark',
            )}
          >
            <span className={clsx(
              'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform duration-150',
              popups && 'translate-x-5',
            )} />
          </button>
        </div>
      </Section>
    </div>
  )
}
