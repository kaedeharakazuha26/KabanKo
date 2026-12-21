package com.kabanko.dto.admin;

import java.math.BigDecimal;

public record ReportBucketDto(
        String label,
        long transactionCount,
        BigDecimal cashInVolume,
        BigDecimal transferVolume
) {
}
