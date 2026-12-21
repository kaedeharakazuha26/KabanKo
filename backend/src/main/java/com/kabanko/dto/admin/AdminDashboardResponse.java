package com.kabanko.dto.admin;

import java.math.BigDecimal;

public record AdminDashboardResponse(
        long totalUsers,
        long activeUsers,
        long disabledUsers,
        BigDecimal totalSystemBalance,
        BigDecimal totalCashInVolume,
        BigDecimal totalTransferVolume,
        long totalTransactions
) {
}
