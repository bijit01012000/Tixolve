import { createBrowserRouter } from 'react-router-dom'
import { AppShell }          from './layout/AppShell'
import { ProtectedRoute }    from '../features/auth/ProtectedRoute'
import { DashboardPage }     from '../features/dashboard/DashboardPage'
import { TicketsPage }       from '../features/tickets/TicketsPage'
import { TicketDetailPage }  from '../features/tickets/TicketDetailPage'
import { KnowledgePage }     from '../features/knowledge/KnowledgePage'
import { KnowledgeDetailPage } from '../features/knowledge/KnowledgeDetailPage'
import { ChatPage }          from '../features/chat/ChatPage'
import { NotificationsPage } from '../features/notifications/NotificationsPage'
import { ArchitecturePage }  from '../features/architecture/ArchitecturePage'
import { PlaceholderPage }   from './pages/PlaceholderPage'
import { NotFoundPage }      from './pages/NotFoundPage'
import { ForbiddenPage }     from './pages/ForbiddenPage'

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    children: [
      { index: true,                  element: <DashboardPage /> },
      { path: 'tickets',              element: <TicketsPage /> },
      { path: 'tickets/:id',          element: <TicketDetailPage /> },
      { path: 'knowledge',            element: <KnowledgePage /> },
      { path: 'knowledge/:documentId',element: <KnowledgeDetailPage /> },
      { path: 'chat',                 element: <ChatPage /> },
      { path: 'chat/:conversationId', element: <ChatPage /> },
      { path: 'notifications',        element: <NotificationsPage /> },
      { path: 'settings',             element: <PlaceholderPage page="settings"  phase={9} /> },
      {
        path: 'architecture',
        element: (
          <ProtectedRoute requireAdmin>
            <ArchitecturePage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  { path: '/403', element: <ForbiddenPage /> },
  { path: '*',    element: <NotFoundPage /> },
])
