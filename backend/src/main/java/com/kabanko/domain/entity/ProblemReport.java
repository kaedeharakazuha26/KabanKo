package com.kabanko.domain.entity;

import com.kabanko.domain.enums.ReportCategory;
import com.kabanko.domain.enums.ReportStatus;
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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Objects;

@Entity
@Table(name = "problem_reports")
public class ProblemReport {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reporter_user_id", nullable = false, updatable = false)
    private User reporter;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 48, updatable = false)
    private ReportCategory category;

    @Column(name = "title", nullable = false, length = 160, updatable = false)
    private String title;

    @Column(name = "description", nullable = false, length = 1500, updatable = false)
    private String description;

    @Column(name = "transaction_reference", length = 64, updatable = false)
    private String transactionReference;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private ReportStatus status;

    @Column(name = "admin_note", length = 1000)
    private String adminNote;

    @Column(name = "resolved_by_username", length = 100)
    private String resolvedByUsername;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ProblemReport() {
        // Required by JPA
    }

    public ProblemReport(
            User reporter,
            ReportCategory category,
            String title,
            String description,
            String transactionReference,
            Instant createdAt
    ) {
        this.reporter = Objects.requireNonNull(reporter, "reporter must not be null");
        this.category = Objects.requireNonNull(category, "category must not be null");
        this.title = requireText(title, "title");
        this.description = requireText(description, "description");
        this.transactionReference = normalizeOptional(transactionReference);
        this.status = ReportStatus.OPEN;
        Instant now = createdAt != null ? createdAt : Instant.now();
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

    public void updateStatus(ReportStatus newStatus, String adminNote, String adminUsername, Instant now) {
        this.status = Objects.requireNonNull(newStatus, "status must not be null");
        if (adminNote != null) {
            this.adminNote = normalizeOptional(adminNote);
        }
        Instant timestamp = now != null ? now : Instant.now();
        if (newStatus == ReportStatus.RESOLVED || newStatus == ReportStatus.REJECTED) {
            this.resolvedByUsername = normalizeOptional(adminUsername);
            this.resolvedAt = timestamp;
        } else {
            this.resolvedByUsername = null;
            this.resolvedAt = null;
        }
        this.updatedAt = timestamp;
    }

    public Long getId() {
        return id;
    }

    public User getReporter() {
        return reporter;
    }

    public ReportCategory getCategory() {
        return category;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getTransactionReference() {
        return transactionReference;
    }

    public ReportStatus getStatus() {
        return status;
    }

    public String getAdminNote() {
        return adminNote;
    }

    public String getResolvedByUsername() {
        return resolvedByUsername;
    }

    public Instant getResolvedAt() {
        return resolvedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    private static String requireText(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldName + " must not be blank");
        }
        return value.trim();
    }

    private static String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
