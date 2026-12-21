package com.kabanko.service;

import com.kabanko.domain.entity.AdminNotification;
import com.kabanko.domain.entity.ProblemReport;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.NotificationType;
import com.kabanko.dto.admin.AdminNotificationDto;
import com.kabanko.dto.admin.AdminNotificationsResponse;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.AdminNotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.List;
import java.util.Map;

@Service
public class AdminNotificationService {

    private static final int MAX_TITLE_LENGTH = 160;
    private static final int MAX_MESSAGE_LENGTH = 500;

    private final AdminNotificationRepository adminNotificationRepository;
    private final Clock clock;

    public AdminNotificationService(AdminNotificationRepository adminNotificationRepository, Clock clock) {
        this.adminNotificationRepository = adminNotificationRepository;
        this.clock = clock;
    }

    @Transactional
    public AdminNotification notifyNewUser(User user) {
        String title = truncate("New user registered: " + user.getFullName(), MAX_TITLE_LENGTH);
        String message = truncate(
                user.getFullName() + " (" + user.getUsername() + ") created a KabanKo account.",
                MAX_MESSAGE_LENGTH
        );
        return adminNotificationRepository.save(new AdminNotification(
                NotificationType.NEW_USER,
                title,
                message,
                String.valueOf(user.getId()),
                clock.instant()
        ));
    }

    @Transactional
    public AdminNotification notifyNewReport(ProblemReport report) {
        String title = truncate("New report: " + report.getTitle(), MAX_TITLE_LENGTH);
        String reporterName = report.getReporter().getFullName();
        String refSuffix = report.getTransactionReference() != null
                ? " (ref " + report.getTransactionReference() + ")"
                : "";
        String message = truncate(
                reporterName + " submitted a " + report.getCategory().name() + " report" + refSuffix + ".",
                MAX_MESSAGE_LENGTH
        );
        return adminNotificationRepository.save(new AdminNotification(
                NotificationType.NEW_REPORT,
                title,
                message,
                String.valueOf(report.getId()),
                clock.instant()
        ));
    }

    @Transactional(readOnly = true)
    public AdminNotificationsResponse getNotifications() {
        long unreadCount = adminNotificationRepository.countByReadFalse();
        List<AdminNotificationDto> items = adminNotificationRepository
                .findTop30ByOrderByCreatedAtDescIdDesc()
                .stream()
                .map(AdminNotificationDto::from)
                .toList();
        return new AdminNotificationsResponse(unreadCount, items);
    }

    @Transactional
    public AdminNotificationDto markRead(Long id) {
        AdminNotification notification = adminNotificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        if (!notification.isRead()) {
            notification.markRead();
            notification = adminNotificationRepository.save(notification);
        }
        return AdminNotificationDto.from(notification);
    }

    @Transactional
    public Map<String, Long> markAllRead() {
        adminNotificationRepository.markAllRead();
        return Map.of("unreadCount", 0L);
    }

    private static String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}
