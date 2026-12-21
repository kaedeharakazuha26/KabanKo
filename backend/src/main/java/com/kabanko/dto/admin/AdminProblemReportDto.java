package com.kabanko.dto.admin;

import com.kabanko.domain.enums.ReportCategory;
import com.kabanko.domain.enums.ReportStatus;

import java.time.Instant;

public record AdminProblemReportDto(
        Long id,
        Long reporterUserId,
        String reporterName,
        String reporterEmail,
        String reporterAccountNumber,
        ReportCategory category,
        String title,
        String description,
        String transactionReference,
        ReportStatus status,
        String adminNote,
        String resolvedByUsername,
        Instant resolvedAt,
        Instant createdAt,
        Instant updatedAt,
        AdminTransactionDto attachedTransaction
) {
}
