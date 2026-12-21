package com.kabanko.dto.banking;

import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;

import java.math.BigDecimal;
import java.time.Instant;

public record TransactionHistoryItemDto(
        String referenceNumber,
        TransactionType type,
        String direction,
        BigDecimal amount,
        BigDecimal balanceAfter,
        String counterpartyAccountNumber,
        String counterpartyName,
        String note,
        TransactionStatus status,
        Instant createdAt
) {
}
