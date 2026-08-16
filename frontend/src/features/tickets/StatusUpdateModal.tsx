import { useState } from 'react'
import { Modal, Button, Select } from '../../shared/ui'
import type { TicketStatus } from './api/ticketApi'
import { useUpdateTicketStatus } from './api/ticketApi'

// Mirrors the backend VALID_TRANSITIONS map exactly
const VALID_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  OPEN:        ['IN_PROGRESS', 'ESCALATED', 'CLOSED'],
  IN_PROGRESS: ['RESOLVED', 'ESCALATED', 'OPEN'],
  RESOLVED:    ['CLOSED', 'OPEN'],
  ESCALATED:   ['IN_PROGRESS', 'CLOSED'],
  CLOSED:      [],
}

const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN:        'Open',
  IN_PROGRESS: 'In Progress',
  RESOLVED:    'Resolved',
  CLOSED:      'Closed',
  ESCALATED:   'Escalated',
}

interface Props {
  open:          boolean
  onClose:       () => void
  ticketId:      string
  currentStatus: TicketStatus
}

export function StatusUpdateModal({ open, onClose, ticketId, currentStatus }: Props) {
  const update   = useUpdateTicketStatus()
  const options  = VALID_TRANSITIONS[currentStatus] ?? []
  const [selected, setSelected] = useState<TicketStatus>(options[0] ?? currentStatus)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    await update.mutateAsync({ id: ticketId, newStatus: selected })
    onClose()
  }

  if (options.length === 0) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Update ticket status"
      description={`Current status: ${STATUS_LABELS[currentStatus]}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="status-form" loading={update.isPending}>
            Update status
          </Button>
        </>
      }
    >
      <form id="status-form" onSubmit={handleSubmit}>
        <Select
          label="New status"
          value={selected}
          onChange={(e) => setSelected(e.target.value as TicketStatus)}
          options={options.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
        />
        <p className="mt-3 text-caption text-slate">
          Only valid transitions from <span className="font-mono">{STATUS_LABELS[currentStatus]}</span> are shown.
        </p>
      </form>
    </Modal>
  )
}
