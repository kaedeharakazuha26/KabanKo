package com.kabanko.dto.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateAvatarRequest(
        @NotBlank(message = "Avatar ID is required.")
        @Size(max = 32, message = "Avatar ID must not exceed 32 characters.")
        String avatarId
) {
}
