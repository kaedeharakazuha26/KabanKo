package com.kabanko.dto.admin;

import java.util.List;

public record AdminNotificationsResponse(
        long unreadCount,
        List<AdminNotificationDto> items
) {
}
