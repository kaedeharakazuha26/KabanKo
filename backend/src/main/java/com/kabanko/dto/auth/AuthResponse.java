package com.kabanko.dto.auth;

public record AuthResponse(
        String token,
        String tokenType,
        UserProfileDto user,
        String message,
        String wittyMessage
) {
}
