package com.kabanko.service;

import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.repository.AccountSecurityLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SecurityLogService {

    private static final int MAX_USERNAME_LENGTH = 100;
    private static final int MAX_IP_LENGTH = 64;
    private static final int MAX_DETAILS_LENGTH = 500;

    private final AccountSecurityLogRepository securityLogRepository;

    public SecurityLogService(AccountSecurityLogRepository securityLogRepository) {
        this.securityLogRepository = securityLogRepository;
    }

    @Transactional
    public AccountSecurityLog record(
            User user,
            String usernameAttempted,
            SecurityEventType type,
            String ipAddress,
            String details
    ) {
        String safeUsername = (usernameAttempted == null || usernameAttempted.isBlank())
                ? "unknown"
                : truncate(usernameAttempted.trim(), MAX_USERNAME_LENGTH);
        String safeIp = ipAddress == null ? null : truncate(ipAddress.trim(), MAX_IP_LENGTH);
        String safeDetails = details == null ? null : truncate(details.trim(), MAX_DETAILS_LENGTH);

        AccountSecurityLog entry = new AccountSecurityLog(user, safeUsername, type, safeIp, safeDetails);
        return securityLogRepository.save(entry);
    }

    @Transactional(readOnly = true)
    public List<SecurityLogDto> getRecentLogsForUser(Long userId) {
        return securityLogRepository.findTop50ByUserIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(SecurityLogDto::from)
                .toList();
    }

    public static String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            String firstHop = forwarded.split(",")[0].trim();
            if (!firstHop.isEmpty()) {
                return firstHop;
            }
        }
        return request.getRemoteAddr();
    }

    private static String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}
