import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'

/** Role check only: AuthProvider already guarantees that someone is signed in. */
export function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdmin } = useAuth()
  return isAdmin ? <>{children}</> : <Navigate to="/403" replace />
}
