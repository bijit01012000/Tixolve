import { Spinner } from '../../shared/ui'

/** Shown while the first page's code is downloading. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="app-backdrop flex min-h-screen items-center justify-center">
      <Spinner size="lg" className="text-teal" />
    </div>
  )
}
