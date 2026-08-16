import { Link } from 'react-router-dom'
import { ShieldOff, ArrowLeft } from 'lucide-react'
import { Button } from '../../shared/ui'

export function ForbiddenPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-5 text-center px-6 bg-paper">
      <div className="rounded-xl bg-error-light p-5">
        <ShieldOff size={32} className="text-error" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-[3rem] font-bold font-mono text-slate-lighter leading-none">403</p>
        <h1 className="text-heading text-ink">Access denied</h1>
        <p className="text-body text-slate max-w-xs">
          You don't have permission to view this page. This area is restricted to admin users.
        </p>
      </div>
      <Link to="/">
        <Button variant="secondary">
          <ArrowLeft size={14} aria-hidden="true" />
          Back to dashboard
        </Button>
      </Link>
    </div>
  )
}
