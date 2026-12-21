package com.kabanko.dto.admin;

import com.kabanko.domain.enums.ReportStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateProblemReportStatusRequest(
        @NotNull(message = "Status is required.")
        ReportStatus status,
        @Size(max = 1000, message = "Admin note must not exceed 1000 characters.")
        String adminNote
) {
}
