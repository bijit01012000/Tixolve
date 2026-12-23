import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell }          from './layout/AppShell'
import { AdminRoute }    from '../features/auth/ProtectedRoute'
import { DashboardPage }     from '../features/dashboard/DashboardPage'
import { ErrorPage }         from './pages/ErrorPage'
import { PageLoading }       from './pages/PageLoading'
import { NotFoundPage }      from './pages/NotFoundPage'
import { ForbiddenPage }     from './pages/ForbiddenPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      { index: true,                  element: <DashboardPage /> },
      { path: 'tickets',              lazy: async () => ({ Component: (await import('../features/tickets/TicketsPage')).TicketsPage }) },
      { path: 'tickets/:id',          lazy: async () => ({ Component: (await import('../features/tickets/TicketDetailPage')).TicketDetailPage }) },
      { path: 'knowledge',            lazy: async () => ({ Component: (await import('../features/knowledge/KnowledgePage')).KnowledgePage }) },
      { path: 'knowledge/:documentId',lazy: async () => ({ Component: (await import('../features/knowledge/KnowledgeDetailPage')).KnowledgeDetailPage }) },
      { path: 'chat',                 lazy: async () => ({ Component: (await import('../features/chat/ChatPage')).ChatPage }) },
      { path: 'chat/:conversationId', lazy: async () => ({ Component: (await import('../features/chat/ChatPage')).ChatPage }) },
      { path: 'notifications',        lazy: async () => ({ Component: (await import('../features/notifications/NotificationsPage')).NotificationsPage }) },
      { path: 'settings',             lazy: async () => ({ Component: (await import('../features/settings/SettingsPage')).SettingsPage }) },
      {
        path: 'architecture',
        lazy: async () => {
          const { ArchitecturePage } = await import('../features/architecture/ArchitecturePage')
          return { element: <AdminRoute><ArchitecturePage /></AdminRoute> }
        },
      },
    ],
  },
  // Keycloak hosts the login form; by the time this renders, the user is signed in.
  { path: '/login', element: <Navigate to="/" replace /> },
  { path: '/403', element: <ForbiddenPage /> },
  { path: '*',    element: <NotFoundPage /> },
])
