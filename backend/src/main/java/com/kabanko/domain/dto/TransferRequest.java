package com.kabanko.domain.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public final class TransferRequest {

    @NotBlank(message = "Recipient account number is required.")
    private final String recipientAccountNumber;

    @NotNull(message = "Amount is required.")
    @DecimalMin(value = "1.00", message = "Amount must be at least 1.00.")
    @DecimalMax(value = "1000000.00", message = "Amount must not exceed 1,000,000.00.")
    @Digits(integer = 7, fraction = 2, message = "Amount must have at most 2 decimal places.")
    private final BigDecimal amount;

    @Size(max = 200, message = "Note must not exceed 200 characters.")
    private final String note;

    @JsonCreator
    public TransferRequest(
            @JsonProperty("recipientAccountNumber") String recipientAccountNumber,
            @JsonProperty("amount") BigDecimal amount,
            @JsonProperty("note") String note
    ) {
        this.recipientAccountNumber = recipientAccountNumber;
        this.amount = amount;
        this.note = note;
    }

    public String getRecipientAccountNumber() {
        return recipientAccountNumber;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getNote() {
        return note;
    }
}
