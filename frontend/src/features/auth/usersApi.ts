import { useQuery } from '@tanstack/react-query'
import api from '../../shared/lib/axios'
import { useAuth } from './AuthProvider'

// Mirrors auth-service UserResponse. Tickets and documents store keycloakId.
export interface UserProfile {
  id:          string
  keycloakId:  string
  email:       string
  displayName: string | null
}

/** Everyone in the tenant. Only agents and admins may list users. */
export function useUsers() {
  const { isAgent } = useAuth()
  return useQuery({
    queryKey: ['users'],
    queryFn:  async (): Promise<UserProfile[]> => (await api.get('/api/auth/users')).data,
    enabled:  isAgent,
    staleTime: 5 * 60_000,
  })
}

/** Turns a user ID into a name: "You", a display name, or a neutral fallback. */
export function useUserName() {
  const { user } = useAuth()
  const { data } = useUsers()
  return (id: string) => {
    if (id === user.id) return 'You'
    const match = data?.find((u) => u.keycloakId === id)
    return match?.displayName ?? match?.email ?? 'Support team member'
  }
}
