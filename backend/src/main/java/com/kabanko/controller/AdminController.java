package com.kabanko.controller;

import com.kabanko.dto.admin.AdminDashboardResponse;
import com.kabanko.dto.admin.AdminReportResponse;
import com.kabanko.dto.admin.AdminTransactionDto;
import com.kabanko.dto.admin.AdminUserDetailDto;
import com.kabanko.dto.admin.AdminUserSummaryDto;
import com.kabanko.dto.admin.UpdateUserStatusRequest;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.AdminService;
import com.kabanko.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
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

    @GetMapping("/reports")
    public ResponseEntity<AdminReportResponse> getReports(
            @RequestParam(name = "period", defaultValue = "daily") String period
    ) {
        return ResponseEntity.ok(adminService.getReports(period));
    }
}
