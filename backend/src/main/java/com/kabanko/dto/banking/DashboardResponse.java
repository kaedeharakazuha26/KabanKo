package com.kabanko.dto.banking;

import com.kabanko.domain.enums.AccountStatus;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        String accountNumber,
        BigDecimal balance,
        AccountStatus accountStatus,
        BigDecimal totalCashIn,
        BigDecimal totalTransferredOut,
        BigDecimal totalReceivedIn,
        List<TransactionHistoryItemDto> recentTransactions
) {
}
