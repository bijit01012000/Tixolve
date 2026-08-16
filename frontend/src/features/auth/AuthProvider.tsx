import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import keycloak from '../../shared/lib/keycloak'

interface AuthUser {
  id:       string
  email:    string
  name:     string
  role:     'ROLE_USER' | 'ROLE_AGENT' | 'ROLE_ADMIN'
  tenantId: string
}

interface AuthContextValue {
  user:          AuthUser | null
  isLoading:     boolean
  isAdmin:       boolean
  isAgent:       boolean
  logout:        () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]         = useState<AuthUser | null>(null)
  const [isLoading, setLoading] = useState(true)

  useEffect(() => {
    keycloak
      .init({
        onLoad:            'login-required',
        pkceMethod:        'S256',
        checkLoginIframe:  false,
      })
      .then((authenticated) => {
        if (authenticated && keycloak.tokenParsed) {
          const parsed = keycloak.tokenParsed as Record<string, unknown>
          const roles  = (parsed['realm_access'] as { roles?: string[] })?.roles ?? []
          const role   = roles.includes('ROLE_ADMIN')
            ? 'ROLE_ADMIN'
            : roles.includes('ROLE_AGENT')
              ? 'ROLE_AGENT'
              : 'ROLE_USER'

          setUser({
            id:       String(parsed['sub']      ?? ''),
            email:    String(parsed['email']    ?? ''),
            name:     String(parsed['name']     ?? parsed['preferred_username'] ?? ''),
            tenantId: String(parsed['tenant_id']?? 'default'),
            role,
          })
        }
      })
      .finally(() => setLoading(false))
  }, [])

  const logout = () => keycloak.logout({ redirectUri: window.location.origin })

  const value: AuthContextValue = {
    user,
    isLoading,
    isAdmin: user?.role === 'ROLE_ADMIN',
    isAgent: user?.role === 'ROLE_AGENT' || user?.role === 'ROLE_ADMIN',
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
