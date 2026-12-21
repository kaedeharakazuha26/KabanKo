package com.kabanko.dto.admin;

import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;

import java.math.BigDecimal;
import java.time.Instant;

public record AdminTransactionDto(
        String referenceNumber,
        TransactionType type,
        String sourceAccountNumber,
        String sourceOwnerName,
        String destinationAccountNumber,
        String destinationOwnerName,
        BigDecimal amount,
        TransactionStatus status,
        String note,
        Instant createdAt,
        boolean reversed,
        String reversalReferenceNumber,
        Long reversedTransactionId,
        String reversedReferenceNumber
) {
}
