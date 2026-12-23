import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Zap } from 'lucide-react'
import keycloak from '../../shared/lib/keycloak'
import api from '../../shared/lib/axios'
import { Button, Spinner } from '../../shared/ui'

interface AuthUser {
  id:       string
  email:    string
  name:     string
  role:     'ROLE_USER' | 'ROLE_AGENT' | 'ROLE_ADMIN'
  tenantId: string
}

interface AuthContextValue {
  user:    AuthUser
  isAdmin: boolean
  isAgent: boolean   // agents and admins
  logout:  () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

// keycloak-js throws if .init() is called twice, and React StrictMode mounts
// twice in dev, so both mounts share one promise.
let initPromise: Promise<boolean> | null = null
function initKeycloak() {
  initPromise ??= keycloak.init({
    onLoad:           'login-required',
    pkceMethod:       'S256',
    checkLoginIframe: false,
  })
  return initPromise
}

function readUser(): AuthUser {
  const t     = (keycloak.tokenParsed ?? {}) as Record<string, unknown>
  const roles = (t['realm_access'] as { roles?: string[] } | undefined)?.roles ?? []
  return {
    id:       String(t['sub'] ?? ''),
    email:    String(t['email'] ?? ''),
    name:     String(t['name'] ?? t['preferred_username'] ?? ''),
    tenantId: String(t['tenant_id'] ?? 'default'),
    role:     roles.includes('ROLE_ADMIN') ? 'ROLE_ADMIN'
            : roles.includes('ROLE_AGENT') ? 'ROLE_AGENT'
            : 'ROLE_USER',
  }
}

/** Renders the app only once the user is signed in. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser]     = useState<AuthUser | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    initKeycloak()
      .then((authenticated) => {
        if (!authenticated) { setFailed(true); return }
        setUser(readUser())
        // Creates the auth-service profile on first login, so agents can see this
        // person's name. Nothing on screen depends on it, so failures are ignored.
        api.get('/api/auth/users/me').catch(() => {})
      })
      .catch(() => setFailed(true))
  }, [])

  if (!user) {
    return (
      <div className="app-backdrop flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br from-teal to-teal-dark shadow-glow">
          <Zap size={26} className="text-[#07181A]" aria-hidden="true" />
        </div>
        {failed ? (
          <div role="alert" className="flex flex-col items-center gap-4">
            <div>
              <p className="text-subheading text-fg">We couldn't reach the sign-in service</p>
              <p className="mt-1 text-body text-muted">It may still be starting up. Try again in a moment.</p>
            </div>
            <Button onClick={() => window.location.reload()}>Try again</Button>
          </div>
        ) : (
          <p role="status" className="flex items-center gap-2 text-body text-muted">
            <Spinner size="sm" /> Signing you in…
          </p>
        )}
      </div>
    )
  }

  const value: AuthContextValue = {
    user,
    isAdmin: user.role === 'ROLE_ADMIN',
    isAgent: user.role !== 'ROLE_USER',
    logout:  () => keycloak.logout({ redirectUri: window.location.origin + '/' }),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
