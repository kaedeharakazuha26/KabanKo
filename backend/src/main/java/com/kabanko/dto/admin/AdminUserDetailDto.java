package com.kabanko.dto.admin;

import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.dto.banking.TransactionHistoryItemDto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record AdminUserDetailDto(
        Long id,
        String username,
        String firstName,
        String lastName,
        String fullName,
        String accountNumber,
        BigDecimal balance,
        AccountStatus status,
        Instant createdAt,
        List<TransactionHistoryItemDto> recentTransactions,
        List<SecurityLogDto> recentSecurityLogs
) {
}
