import { AlertTriangle } from 'lucide-react'
import { Button } from './Button'

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export function ErrorState({ message = 'Something went wrong. Please try again.', onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center px-6">
      <div className="rounded-xl bg-error-light p-4 ring-1 ring-inset ring-error/25">
        <AlertTriangle size={28} className="text-error" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-subheading text-fg">Failed to load</p>
        <p className="text-body text-slate max-w-xs">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
