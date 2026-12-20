package com.kabanko.domain.entity;

import com.kabanko.domain.enums.SecurityEventType;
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

import java.time.Instant;
import java.util.Objects;

@Entity
@Immutable
@Table(name = "account_security_logs")
public class AccountSecurityLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", updatable = false)
    private User user;

    @Column(name = "username_attempted", nullable = false, length = 100, updatable = false)
    private String usernameAttempted;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 64, updatable = false)
    private SecurityEventType eventType;

    @Column(name = "ip_address", length = 64, updatable = false)
    private String ipAddress;

    @Column(name = "details", length = 500, updatable = false)
    private String details;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected AccountSecurityLog() {
        // Required by JPA
    }

    public AccountSecurityLog(
            User user,
            String usernameAttempted,
            SecurityEventType eventType,
            String ipAddress,
            String details
    ) {
        if (usernameAttempted == null || usernameAttempted.isBlank()) {
            throw new IllegalArgumentException("usernameAttempted must not be blank");
        }
        this.user = user;
        this.usernameAttempted = usernameAttempted.trim();
        this.eventType = Objects.requireNonNull(eventType, "eventType must not be null");
        this.ipAddress = ipAddress;
        this.details = details;
        this.createdAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getUsernameAttempted() {
        return usernameAttempted;
    }

    public SecurityEventType getEventType() {
        return eventType;
    }

    public String getIpAddress() {
        return ipAddress;
    }

    public String getDetails() {
        return details;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
