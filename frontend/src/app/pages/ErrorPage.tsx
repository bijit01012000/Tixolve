import { useEffect } from 'react'
import { useRouteError } from 'react-router-dom'
import { Button } from '../../shared/ui'

/** Shown when a page crashes, or when its code no longer exists after a new deploy. */
export function ErrorPage() {
  const error = useRouteError()
  useEffect(() => { console.error(error) }, [error])

  return (
    <div role="alert" className="app-backdrop flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <div>
        <h1 className="text-heading text-fg">This page didn't load</h1>
        <p className="mt-2 max-w-sm text-body text-muted">
          The app may have been updated since you opened it. Reloading usually fixes this.
        </p>
      </div>
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </div>
  )
}
