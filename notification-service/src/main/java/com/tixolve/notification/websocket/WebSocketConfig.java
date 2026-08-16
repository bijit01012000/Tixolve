package com.tixolve.notification.websocket;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * STOMP over WebSocket (with SockJS fallback for browsers/proxies that block
 * raw WebSocket upgrades). Endpoint: /ws. Per-user push uses Spring's
 * "/user" destination prefix — SimpMessagingTemplate.convertAndSendToUser(userId, ...)
 * resolves to this session via the Principal set in UserPrincipalHandshakeHandler.
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
            .addInterceptors(new UserHandshakeInterceptor())
            .setHandshakeHandler(new UserPrincipalHandshakeHandler())
            .setAllowedOriginPatterns("*")   // frontend origin restricted at api-gateway/CORS layer
            .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }
}
