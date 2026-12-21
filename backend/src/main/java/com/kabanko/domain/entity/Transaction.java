package com.kabanko.domain.entity;

import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.exception.InvalidAmountException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Objects;

@Entity
@Immutable
@Table(name = "transactions")
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "reference_number", nullable = false, unique = true, length = 64, updatable = false)
    private String referenceNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 32, updatable = false)
    private TransactionType type;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_account_id", updatable = false)
    private BankAccount sourceAccount;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "destination_account_id", nullable = false, updatable = false)
    private BankAccount destinationAccount;

    @Column(name = "amount", nullable = false, precision = 19, scale = 2, updatable = false)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32, updatable = false)
    private TransactionStatus status;

    @Column(name = "note", length = 200, updatable = false)
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "reversed_transaction_id", updatable = false)
    private Long reversedTransactionId;

    protected Transaction() {
        // Required by JPA
    }

    public Transaction(
            String referenceNumber,
            TransactionType type,
            BankAccount sourceAccount,
            BankAccount destinationAccount,
            BigDecimal amount,
            TransactionStatus status,
            String note,
            Instant createdAt
    ) {
        this(
                referenceNumber,
                type,
                sourceAccount,
                destinationAccount,
                amount,
                status,
                note,
                createdAt,
                null
        );
    }

    public Transaction(
            String referenceNumber,
            TransactionType type,
            BankAccount sourceAccount,
            BankAccount destinationAccount,
            BigDecimal amount,
            TransactionStatus status,
            String note,
            Instant createdAt,
            Long reversedTransactionId
    ) {
        if (referenceNumber == null || referenceNumber.isBlank()) {
            throw new IllegalArgumentException("referenceNumber must not be blank");
        }
        if (amount == null || amount.scale() > 2 || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidAmountException("Transaction amount must be positive with at most 2 decimal places.");
        }
        this.referenceNumber = referenceNumber.trim();
        this.type = Objects.requireNonNull(type, "type must not be null");
        this.sourceAccount = sourceAccount;
        this.destinationAccount = Objects.requireNonNull(destinationAccount, "destinationAccount must not be null");
        this.amount = amount.setScale(2, RoundingMode.HALF_UP);
        this.status = Objects.requireNonNull(status, "status must not be null");
        this.note = note;
        this.createdAt = createdAt != null ? createdAt : Instant.now();
        this.reversedTransactionId = reversedTransactionId;
    }

    public Long getId() {
        return id;
    }

    public String getReferenceNumber() {
        return referenceNumber;
    }

    public TransactionType getType() {
        return type;
    }

    public BankAccount getSourceAccount() {
        return sourceAccount;
    }

    public BankAccount getDestinationAccount() {
        return destinationAccount;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public TransactionStatus getStatus() {
        return status;
    }

    public String getNote() {
        return note;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Long getReversedTransactionId() {
        return reversedTransactionId;
    }
}
