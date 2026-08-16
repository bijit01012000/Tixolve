package com.tixolve.chat.config;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ChatClientConfig {

    // ChatClient wraps ChatModel and provides a fluent builder API for prompts.
    // The ChatModel bean is provided by whichever Spring AI starter is on the
    // classpath (Ollama locally, Anthropic in the 'claude' profile).
    @Bean
    public ChatClient chatClient(ChatModel chatModel) {
        return ChatClient.builder(chatModel).build();
    }
}
