package com.kabanko.dto.admin;

import com.kabanko.domain.entity.AdminNotification;
import com.kabanko.domain.enums.NotificationType;

import java.time.Instant;

public record AdminNotificationDto(
        Long id,
        NotificationType type,
        String title,
        String message,
        String referenceId,
        boolean read,
        Instant createdAt
) {
    public static AdminNotificationDto from(AdminNotification notification) {
        return new AdminNotificationDto(
                notification.getId(),
                notification.getType(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getReferenceId(),
                notification.isRead(),
                notification.getCreatedAt()
        );
    }
}
