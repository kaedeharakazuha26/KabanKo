package com.kabanko.dto.auth;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.domain.enums.UserRole;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;

public record UserProfileDto(
        Long id,
        String username,
        String firstName,
        String lastName,
        String fullName,
        UserRole role,
        AccountStatus status,
        String accountNumber,
        BigDecimal balance,
        AccountStatus accountStatus,
        String avatarId,
        Instant createdAt
) {
    public static UserProfileDto from(User user, BankAccount account) {
        return new UserProfileDto(
                user.getId(),
                user.getUsername(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                user.getRole(),
                user.getStatus(),
                account != null ? account.getAccountNumber() : null,
                account != null ? account.getBalance().setScale(2, RoundingMode.HALF_UP) : null,
                account != null ? account.getStatus() : null,
                user.getAvatarId() != null ? user.getAvatarId() : "sprout",
                user.getCreatedAt()
        );
    }
}
