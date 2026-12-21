package com.kabanko.dto.admin;

import com.kabanko.domain.enums.AccountStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminUserSummaryDto(
        Long id,
        String username,
        String firstName,
        String lastName,
        String fullName,
        String accountNumber,
        BigDecimal balance,
        AccountStatus status,
        Instant createdAt
) {
}
