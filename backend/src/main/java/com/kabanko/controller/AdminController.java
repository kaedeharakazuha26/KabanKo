package com.kabanko.controller;

import com.kabanko.dto.admin.AdminDashboardResponse;
import com.kabanko.dto.admin.AdminNotificationDto;
import com.kabanko.dto.admin.AdminNotificationsResponse;
import com.kabanko.dto.admin.AdminProblemReportDto;
import com.kabanko.dto.admin.AdminReportResponse;
import com.kabanko.dto.admin.AdminTransactionDto;
import com.kabanko.dto.admin.AdminUserDetailDto;
import com.kabanko.dto.admin.AdminUserSummaryDto;
import com.kabanko.dto.admin.ReverseTransactionRequest;
import com.kabanko.dto.admin.UpdateProblemReportStatusRequest;
import com.kabanko.dto.admin.UpdateUserStatusRequest;
import com.kabanko.dto.auth.AuthResponse;
import com.kabanko.dto.auth.ChangePasswordRequest;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.AdminNotificationService;
import com.kabanko.service.AdminService;
import com.kabanko.service.AuthService;
import com.kabanko.service.ProblemReportService;
import com.kabanko.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;
    private final AdminNotificationService adminNotificationService;
    private final ProblemReportService problemReportService;
    private final AuthService authService;
    private final SecurityLogService securityLogService;

    public AdminController(
            AdminService adminService,
            AdminNotificationService adminNotificationService,
            ProblemReportService problemReportService,
            AuthService authService,
            SecurityLogService securityLogService
    ) {
        this.adminService = adminService;
        this.adminNotificationService = adminNotificationService;
        this.problemReportService = problemReportService;
        this.authService = authService;
        this.securityLogService = securityLogService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<AdminDashboardResponse> getDashboard() {
        return ResponseEntity.ok(adminService.getDashboard());
    }

    @GetMapping("/users")
    public ResponseEntity<PagedResponse<AdminUserSummaryDto>> getUsers(
            @RequestParam(name = "search", defaultValue = "") String search,
            @RequestParam(name = "status", defaultValue = "ALL") String status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminService.getUsers(search, status, page, size));
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<AdminUserDetailDto> getUserDetail(@PathVariable("userId") Long userId) {
        return ResponseEntity.ok(adminService.getUserDetail(userId));
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<AdminUserSummaryDto> updateUserStatus(
            @PathVariable("userId") Long userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            @AuthenticationPrincipal KaBankoUserDetails principal,
            HttpServletRequest servletRequest
    ) {
        return ResponseEntity.ok(adminService.updateUserStatus(
                userId,
                request,
                principal.getUsername(),
                SecurityLogService.extractClientIp(servletRequest)
        ));
    }

    @GetMapping("/transactions")
    public ResponseEntity<PagedResponse<AdminTransactionDto>> getTransactions(
            @RequestParam(name = "search", defaultValue = "") String search,
            @RequestParam(name = "type", defaultValue = "ALL") String type,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(adminService.getTransactions(search, type, page, size));
    }

    @PostMapping("/transactions/{referenceNumber}/reverse")
    public ResponseEntity<AdminTransactionDto> reverseTransaction(
            @PathVariable("referenceNumber") String referenceNumber,
            @Valid @RequestBody(required = false) ReverseTransactionRequest request,
            @AuthenticationPrincipal KaBankoUserDetails principal,
            HttpServletRequest servletRequest
    ) {
        return ResponseEntity.ok(adminService.reverseTransaction(
                referenceNumber,
                request,
                principal.getUsername(),
                SecurityLogService.extractClientIp(servletRequest)
        ));
    }

    @GetMapping("/reports")
    public ResponseEntity<AdminReportResponse> getReports(
            @RequestParam(name = "period", defaultValue = "daily") String period
    ) {
        return ResponseEntity.ok(adminService.getReports(period));
    }

    @GetMapping("/notifications")
    public ResponseEntity<AdminNotificationsResponse> getNotifications() {
        return ResponseEntity.ok(adminNotificationService.getNotifications());
    }

    @PatchMapping("/notifications/{id}/read")
    public ResponseEntity<AdminNotificationDto> markNotificationRead(@PathVariable("id") Long id) {
        return ResponseEntity.ok(adminNotificationService.markRead(id));
    }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Map<String, Long>> markAllNotificationsRead() {
        return ResponseEntity.ok(adminNotificationService.markAllRead());
    }

    @GetMapping("/reports-inbox")
    public ResponseEntity<PagedResponse<AdminProblemReportDto>> getReportsInbox(
            @RequestParam(name = "status", defaultValue = "ALL") String status,
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size
    ) {
        return ResponseEntity.ok(problemReportService.getAdminReports(status, page, size));
    }

    @GetMapping("/reports-inbox/open-count")
    public ResponseEntity<Map<String, Long>> getReportsOpenCount() {
        return ResponseEntity.ok(Map.of("openCount", problemReportService.getOpenCount()));
    }

    @PatchMapping("/reports-inbox/{reportId}")
    public ResponseEntity<AdminProblemReportDto> updateReportStatus(
            @PathVariable("reportId") Long reportId,
            @Valid @RequestBody UpdateProblemReportStatusRequest request,
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(problemReportService.updateReportStatus(
                reportId,
                request,
                principal.getUsername()
        ));
    }

    @PutMapping("/security/password")
    public ResponseEntity<AuthResponse> changeAdminPassword(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest servletRequest
    ) {
        return ResponseEntity.ok(authService.changePassword(
                principal.getUserId(),
                request,
                SecurityLogService.extractClientIp(servletRequest)
        ));
    }

    @GetMapping("/security/logs")
    public ResponseEntity<List<SecurityLogDto>> getAdminSecurityLogs(
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(securityLogService.getRecentLogsForUser(principal.getUserId()));
    }
}
