package com.kabanko.dto.admin;

import com.kabanko.domain.enums.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateUserStatusRequest(
        @NotNull(message = "Status is required.")
        AccountStatus status
) {
}
