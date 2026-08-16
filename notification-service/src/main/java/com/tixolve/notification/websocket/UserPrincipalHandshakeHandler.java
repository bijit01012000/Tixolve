package com.tixolve.notification.websocket;

import org.springframework.http.server.ServerHttpRequest;
import org.springframework.lang.NonNull;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.support.DefaultHandshakeHandler;

import java.security.Principal;
import java.util.Map;

/**
 * Turns the userId stashed by UserHandshakeInterceptor into the WebSocket
 * session's Principal, so SimpMessagingTemplate.convertAndSendToUser(userId, ...)
 * can address this specific connection. Without a Principal, Spring has no way
 * to route a per-user message — it would only support broadcast topics.
 */
public class UserPrincipalHandshakeHandler extends DefaultHandshakeHandler {

    @Override
    protected Principal determineUser(@NonNull ServerHttpRequest request, @NonNull WebSocketHandler wsHandler,
                                      @NonNull Map<String, Object> attributes) {
        String userId = (String) attributes.get("userId");
        return userId != null ? new StompPrincipal(userId) : super.determineUser(request, wsHandler, attributes);
    }

    private record StompPrincipal(String name) implements Principal {
        @Override
        public String getName() { return name; }
    }
}
