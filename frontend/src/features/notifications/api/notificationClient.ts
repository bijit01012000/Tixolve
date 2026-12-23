import { Client } from '@stomp/stompjs'
import keycloak from '../../../shared/lib/keycloak'

// ── Types ─────────────────────────────────────────────────────────────────────
// Mirror notification-service NotificationMessage (pushed over STOMP).

export type NotificationType = 'TICKET_CREATED' | 'TICKET_STATUS_CHANGED'

export interface NotificationMessage {
  id:              string
  type:            NotificationType
  message:         string
  relatedEntityId: string | null
  createdAt:       string
}

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

// "/ws/websocket" is the plain WebSocket transport of the server's "/ws" endpoint.
const WS_URL = `${API_BASE.replace(/^http/, 'ws')}/ws/websocket`

/**
 * STOMP connection to notification-service (via api-gateway /ws route).
 *
 * The browser WebSocket API can't set an Authorization header on the handshake,
 * so we pass the access token as a query param. A dedicated gateway filter
 * (WebSocketTokenHeaderFilter) promotes it to a Bearer header before Spring
 * Security runs — the gateway then injects X-User-Id, which the server's
 * handshake interceptor uses to bind this session to the user. Per-user pushes
 * arrive on the Spring "/user/queue/notifications" destination.
 */
export function createNotificationClient(
  onMessage: (n: NotificationMessage) => void,
  onStatusChange: (connected: boolean) => void,
): Client {
  const client = new Client({
    reconnectDelay: 5000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,

    // Runs before every (re)connect, so a long session never reconnects with an expired token.
    beforeConnect: async () => {
      await keycloak.updateToken(30).catch(() => { /* the reconnect will retry */ })
      client.brokerURL = `${WS_URL}?access_token=${keycloak.token ?? ''}`
    },

    onConnect: () => {
      onStatusChange(true)
      client.subscribe('/user/queue/notifications', (frame) => {
        try {
          onMessage(JSON.parse(frame.body) as NotificationMessage)
        } catch {
          /* ignore malformed frame */
        }
      })
    },

    onDisconnect:     () => onStatusChange(false),
    onWebSocketClose: () => onStatusChange(false),
    onStompError:     () => onStatusChange(false),
  })

  return client
}
