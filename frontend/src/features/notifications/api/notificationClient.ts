import { Client } from '@stomp/stompjs'
import type { IStompSocket } from '@stomp/stompjs'
import SockJS from 'sockjs-client'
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

// SockJS's DOM-typed socket doesn't structurally match stompjs's IStompSocket
// interface (a long-standing interop gap between the two libraries), so we build
// the transport through this narrow adapter rather than sprinkling `any` casts.
// The access token rides as a query param (see createNotificationClient docs).
function sockJsTransport(): IStompSocket {
  return new SockJS(
    `${API_BASE}/ws?access_token=${keycloak.token ?? ''}`,
  ) as unknown as IStompSocket
}

/**
 * STOMP-over-SockJS connection to notification-service (via api-gateway /ws route).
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
    // SockJS needs an http(s):// URL, not ws://. stompjs drives it via webSocketFactory.
    webSocketFactory: sockJsTransport,
    reconnectDelay: 5000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,

    // Refresh the token before each (re)connect so long-lived sessions don't
    // reconnect with an expired token after the gateway rejects the handshake.
    // The factory reads keycloak.token afresh each call, so no reassignment needed.
    beforeConnect: async () => {
      if (keycloak.authenticated) {
        await keycloak.updateToken(30).catch(() => { /* reconnect will retry */ })
      }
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
