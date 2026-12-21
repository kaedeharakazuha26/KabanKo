package com.kabanko.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
public class RestAccessDeniedHandler implements AccessDeniedHandler {

    private static final String DEFAULT_MESSAGE = "Access denied.";
    private static final String DEFAULT_WITTY_MESSAGE = "Wrong clearance level. That vault door is locked for your role.";

    private final ObjectMapper objectMapper;

    public RestAccessDeniedHandler(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public void handle(
            HttpServletRequest request,
            HttpServletResponse response,
            AccessDeniedException accessDeniedException
    ) throws IOException {
        RestAuthenticationEntryPoint.writeError(
                response,
                objectMapper,
                HttpStatus.FORBIDDEN,
                DEFAULT_MESSAGE,
                DEFAULT_WITTY_MESSAGE
        );
    }
}
