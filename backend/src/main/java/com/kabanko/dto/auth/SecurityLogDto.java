package com.kabanko.dto.auth;

import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.enums.SecurityEventType;

import java.time.Instant;

public record SecurityLogDto(
        Long id,
        SecurityEventType eventType,
        String usernameAttempted,
        String ipAddress,
        String details,
        Instant createdAt
) {
    public static SecurityLogDto from(AccountSecurityLog log) {
        return new SecurityLogDto(
                log.getId(),
                log.getEventType(),
                log.getUsernameAttempted(),
                log.getIpAddress(),
                log.getDetails(),
                log.getCreatedAt()
        );
    }
}
