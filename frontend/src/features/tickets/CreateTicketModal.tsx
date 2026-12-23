import { useState } from 'react'
import { Modal, Button, Input, Textarea, Select } from '../../shared/ui'
import type { Priority } from './api/ticketApi'
import { useCreateTicket } from './api/ticketApi'

interface Props {
  open:    boolean
  onClose: () => void
}

const PRIORITY_OPTIONS = [
  { value: 'LOW',    label: 'Low — general question or request' },
  { value: 'MEDIUM', label: 'Medium — standard issue'           },
  { value: 'HIGH',   label: 'High — impacting work'             },
  { value: 'URGENT', label: 'Urgent — critical, needs immediate attention' },
]

export function CreateTicketModal({ open, onClose }: Props) {
  const create = useCreateTicket()
  const [subject,     setSubject]     = useState('')
  const [description, setDescription] = useState('')
  const [priority,    setPriority]    = useState<Priority>('MEDIUM')
  const [errors,      setErrors]      = useState<Record<string, string>>({})

  function validate() {
    const e: Record<string, string> = {}
    if (!subject.trim())     e.subject     = 'Subject is required'
    if (subject.length > 200) e.subject    = 'Subject must be under 200 characters'
    return e
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setErrors({})
    // On failure the hook shows a toast and the form stays open with the text intact.
    create.mutate(
      { subject: subject.trim(), description: description.trim(), priority },
      { onSuccess: resetAndClose },
    )
  }

  function handleClose() {
    if (!create.isPending) resetAndClose()
  }

  function resetAndClose() {
    setSubject('')
    setDescription('')
    setPriority('MEDIUM')
    setErrors({})
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create support ticket"
      description="Describe your issue and we'll route it to the right team."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={create.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="create-ticket-form" loading={create.isPending}>
            Create ticket
          </Button>
        </>
      }
    >
      <form id="create-ticket-form" onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Subject"
          placeholder="Brief summary of the issue"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          error={errors.subject}
          maxLength={200}
          required
          autoFocus
        />
        <Textarea
          label="Description"
          placeholder="Provide as much detail as possible — steps to reproduce, expected vs actual behaviour, any error messages."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          helper="Optional but helps us resolve faster"
        />
        <Select
          label="Priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
          options={PRIORITY_OPTIONS}
        />
      </form>
    </Modal>
  )
}
