package com.kabanko.controller;

import com.kabanko.dto.auth.AuthResponse;
import com.kabanko.dto.auth.ChangePasswordRequest;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.dto.auth.UpdateAvatarRequest;
import com.kabanko.dto.auth.UserProfileDto;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.AuthService;
import com.kabanko.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/customer/security")
public class CustomerSecurityController {

    private final AuthService authService;
    private final SecurityLogService securityLogService;

    public CustomerSecurityController(AuthService authService, SecurityLogService securityLogService) {
        this.authService = authService;
        this.securityLogService = securityLogService;
    }

    @PutMapping("/password")
    public ResponseEntity<AuthResponse> changePassword(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest servletRequest
    ) {
        AuthResponse response = authService.changePassword(
                principal.getUserId(),
                request,
                SecurityLogService.extractClientIp(servletRequest)
        );
        return ResponseEntity.ok(response);
    }

    @PutMapping("/avatar")
    public ResponseEntity<UserProfileDto> updateAvatar(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            @Valid @RequestBody UpdateAvatarRequest request
    ) {
        return ResponseEntity.ok(authService.updateAvatar(principal.getUserId(), request.avatarId()));
    }

    @GetMapping("/logs")
    public ResponseEntity<List<SecurityLogDto>> getSecurityLogs(
            @AuthenticationPrincipal KaBankoUserDetails principal
    ) {
        return ResponseEntity.ok(securityLogService.getRecentLogsForUser(principal.getUserId()));
    }
}
