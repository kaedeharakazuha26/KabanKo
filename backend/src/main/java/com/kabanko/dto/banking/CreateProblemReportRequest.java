package com.kabanko.dto.banking;

import com.kabanko.domain.enums.ReportCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateProblemReportRequest(
        @NotNull(message = "Category is required.")
        ReportCategory category,
        @NotBlank(message = "Title is required.")
        @Size(max = 160, message = "Title must not exceed 160 characters.")
        String title,
        @NotBlank(message = "Description is required.")
        @Size(max = 1500, message = "Description must not exceed 1500 characters.")
        String description,
        @Size(max = 64, message = "Transaction reference must not exceed 64 characters.")
        String transactionReference
) {
}
