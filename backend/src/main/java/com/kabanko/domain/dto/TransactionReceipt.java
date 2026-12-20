package com.kabanko.domain.dto;

import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;

import java.math.BigDecimal;
import java.time.Instant;

public final class TransactionReceipt {

    private final String referenceNumber;
    private final TransactionType type;
    private final BigDecimal amount;
    private final BigDecimal balanceAfter;
    private final String counterpartyAccountNumber;
    private final String counterpartyName;
    private final String note;
    private final TransactionStatus status;
    private final Instant createdAt;
    private final String wittyMessage;

    public TransactionReceipt(
            String referenceNumber,
            TransactionType type,
            BigDecimal amount,
            BigDecimal balanceAfter,
            String counterpartyAccountNumber,
            String counterpartyName,
            String note,
            TransactionStatus status,
            Instant createdAt,
            String wittyMessage
    ) {
        this.referenceNumber = referenceNumber;
        this.type = type;
        this.amount = amount;
        this.balanceAfter = balanceAfter;
        this.counterpartyAccountNumber = counterpartyAccountNumber;
        this.counterpartyName = counterpartyName;
        this.note = note;
        this.status = status;
        this.createdAt = createdAt;
        this.wittyMessage = wittyMessage;
    }

    public String getReferenceNumber() {
        return referenceNumber;
    }

    public TransactionType getType() {
        return type;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public BigDecimal getBalanceAfter() {
        return balanceAfter;
    }

    public String getCounterpartyAccountNumber() {
        return counterpartyAccountNumber;
    }

    public String getCounterpartyName() {
        return counterpartyName;
    }

    public String getNote() {
        return note;
    }

    public TransactionStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public String getWittyMessage() {
        return wittyMessage;
    }
}
