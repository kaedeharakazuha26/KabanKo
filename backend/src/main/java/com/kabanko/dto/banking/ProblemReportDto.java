package com.kabanko.dto.banking;

import com.kabanko.domain.entity.ProblemReport;
import com.kabanko.domain.enums.ReportCategory;
import com.kabanko.domain.enums.ReportStatus;

import java.time.Instant;

public record ProblemReportDto(
        Long id,
        ReportCategory category,
        String title,
        String description,
        String transactionReference,
        ReportStatus status,
        String adminNote,
        Instant resolvedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static ProblemReportDto from(ProblemReport report) {
        return new ProblemReportDto(
                report.getId(),
                report.getCategory(),
                report.getTitle(),
                report.getDescription(),
                report.getTransactionReference(),
                report.getStatus(),
                report.getAdminNote(),
                report.getResolvedAt(),
                report.getCreatedAt(),
                report.getUpdatedAt()
        );
    }
}
