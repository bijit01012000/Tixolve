import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '../../shared/ui'

export function NotFoundPage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-5 text-center px-6 bg-paper">
      <p className="text-[6rem] font-bold font-mono text-slate-lighter leading-none">404</p>
      <div className="flex flex-col gap-2">
        <h1 className="text-heading text-ink">Page not found</h1>
        <p className="text-body text-slate max-w-xs">
          This page doesn't exist or you may not have access to it.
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
