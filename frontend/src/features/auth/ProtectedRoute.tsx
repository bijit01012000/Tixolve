import { Navigate } from 'react-router-dom'
import { useAuth } from './AuthProvider'

interface Props {
  children:    React.ReactNode
  requireAdmin?: boolean
  requireAgent?: boolean
}

export function ProtectedRoute({ children, requireAdmin, requireAgent }: Props) {
  const { user, isLoading, isAdmin, isAgent } = useAuth()

  if (isLoading) return null

  if (!user) return <Navigate to="/login" replace />

  if (requireAdmin && !isAdmin)  return <Navigate to="/403" replace />
  if (requireAgent && !isAgent)  return <Navigate to="/403" replace />

  return <>{children}</>
}
