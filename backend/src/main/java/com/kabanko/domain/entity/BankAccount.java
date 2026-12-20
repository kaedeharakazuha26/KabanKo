package com.kabanko.domain.entity;

import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.exception.InsufficientBalanceException;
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
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "bank_accounts")
public class BankAccount {

    public static final BigDecimal MIN_TRANSACTION_AMOUNT = new BigDecimal("1.00");
    public static final BigDecimal MAX_TRANSACTION_AMOUNT = new BigDecimal("1000000.00");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true, updatable = false)
    private User user;

    @Column(name = "account_number", nullable = false, unique = true, length = 32, updatable = false)
    private String accountNumber;

    @Column(name = "balance", nullable = false, precision = 19, scale = 2)
    private BigDecimal balance;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private AccountStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected BankAccount() {
        // Required by JPA
    }

    public BankAccount(User user, String accountNumber, BigDecimal initialBalance) {
        this.user = Objects.requireNonNull(user, "user must not be null");
        if (accountNumber == null || accountNumber.isBlank()) {
            throw new IllegalArgumentException("accountNumber must not be blank");
        }
        this.accountNumber = accountNumber.trim();
        this.balance = validateInitialBalance(initialBalance);
        this.status = AccountStatus.ACTIVE;
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PrePersist
    private void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        if (this.updatedAt == null) {
            this.updatedAt = now;
        }
    }

    @PreUpdate
    private void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getAccountNumber() {
        return accountNumber;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public AccountStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public boolean isActive() {
        return this.status == AccountStatus.ACTIVE;
    }

    public void deposit(BigDecimal amount) {
        ensureActive();
        BigDecimal normalized = validateAmount(amount);
        this.balance = this.balance.add(normalized).setScale(2, RoundingMode.HALF_UP);
        this.updatedAt = Instant.now();
    }

    public void withdraw(BigDecimal amount) {
        ensureActive();
        BigDecimal normalized = validateAmount(amount);
        if (this.balance.compareTo(normalized) < 0) {
            throw new InsufficientBalanceException(
                    "Insufficient balance to withdraw " + normalized.toPlainString() + "."
            );
        }
        this.balance = this.balance.subtract(normalized).setScale(2, RoundingMode.HALF_UP);
        this.updatedAt = Instant.now();
    }

    public void activate() {
        this.status = AccountStatus.ACTIVE;
        this.updatedAt = Instant.now();
    }

    public void deactivate() {
        this.status = AccountStatus.DISABLED;
        this.updatedAt = Instant.now();
    }

    private void ensureActive() {
        if (this.status != AccountStatus.ACTIVE) {
            throw new AccountDisabledException("Account " + this.accountNumber + " is disabled.");
        }
    }

    private BigDecimal validateInitialBalance(BigDecimal amount) {
        if (amount == null) {
            throw new InvalidAmountException("Initial balance amount is required.");
        }
        if (amount.scale() > 2) {
            throw new InvalidAmountException("Initial balance amount cannot have more than 2 decimal places.");
        }
        if (amount.compareTo(BigDecimal.ZERO) < 0) {
            throw new InvalidAmountException("Initial balance amount cannot be negative.");
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal validateAmount(BigDecimal amount) {
        if (amount == null) {
            throw new InvalidAmountException("Transaction amount is required.");
        }
        if (amount.scale() > 2) {
            throw new InvalidAmountException("Transaction amount cannot have more than 2 decimal places.");
        }
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidAmountException("Transaction amount must be greater than zero.");
        }
        if (amount.compareTo(MIN_TRANSACTION_AMOUNT) < 0) {
            throw new InvalidAmountException("Transaction amount must be at least 1.00.");
        }
        if (amount.compareTo(MAX_TRANSACTION_AMOUNT) > 0) {
            throw new InvalidAmountException("Transaction amount must not exceed 1,000,000.00.");
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }
}
