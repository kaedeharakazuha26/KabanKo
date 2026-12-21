package com.kabanko.dto.admin;

import jakarta.validation.constraints.Size;

public record ReverseTransactionRequest(
        @Size(max = 160, message = "Reversal reason must not exceed 160 characters.")
        String reason,
        Long reportId
) {
}
