import { Button, Select } from '../../shared/ui'
import { useAuth } from '../auth/AuthProvider'
import { useUsers } from '../auth/usersApi'
import { useAssignTicket } from './api/ticketApi'

export function AssigneePicker({ ticketId, assigneeId }: { ticketId: string; assigneeId: string | null }) {
  const { user } = useAuth()
  const { data: users = [] } = useUsers()
  const assign = useAssignTicket()

  const options = users.map((u) => ({
    value: u.keycloakId,
    label: `${u.displayName ?? u.email}${u.keycloakId === user.id ? ' (you)' : ''}`,
  }))
  // Keep the current assignee selectable even if their account was deactivated.
  if (assigneeId && !options.some((o) => o.value === assigneeId)) {
    options.unshift({ value: assigneeId, label: assigneeId === user.id ? 'You' : 'Former team member' })
  }

  return (
    <div className="flex w-full flex-col items-start gap-2">
      <Select
        aria-label="Assignee"
        placeholder="Unassigned"
        value={assigneeId ?? ''}
        options={options}
        disabled={assign.isPending}
        onChange={(e) => assign.mutate({ id: ticketId, assigneeId: e.target.value })}
        className="min-w-44"
      />
      {assigneeId !== user.id && (
        <Button
          variant="ghost" size="sm" className="-ml-1"
          loading={assign.isPending}
          onClick={() => assign.mutate({ id: ticketId, assigneeId: user.id })}
        >
          Assign to me
        </Button>
      )}
    </div>
  )
}
