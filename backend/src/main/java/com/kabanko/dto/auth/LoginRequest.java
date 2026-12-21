package com.kabanko.dto.auth;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @JsonAlias({"email", "identifier", "mobileNumber"})
        @NotBlank(message = "Email or mobile number is required.")
        String username,

        @NotBlank(message = "Password is required.")
        String password
) {
}
