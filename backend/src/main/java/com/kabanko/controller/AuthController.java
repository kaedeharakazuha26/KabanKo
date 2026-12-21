package com.kabanko.controller;

import com.kabanko.dto.auth.AuthResponse;
import com.kabanko.dto.auth.LoginRequest;
import com.kabanko.dto.auth.RegisterRequest;
import com.kabanko.dto.auth.UserProfileDto;
import com.kabanko.security.KaBankoUserDetails;
import com.kabanko.service.AuthService;
import com.kabanko.service.SecurityLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest servletRequest
    ) {
        AuthResponse response = authService.register(request, SecurityLogService.extractClientIp(servletRequest));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest servletRequest
    ) {
        AuthResponse response = authService.login(request, SecurityLogService.extractClientIp(servletRequest));
        return ResponseEntity.ok(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout(
            @AuthenticationPrincipal KaBankoUserDetails principal,
            HttpServletRequest servletRequest
    ) {
        Map<String, String> response = authService.logout(
                principal.getUserId(),
                SecurityLogService.extractClientIp(servletRequest)
        );
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileDto> me(@AuthenticationPrincipal KaBankoUserDetails principal) {
        return ResponseEntity.ok(authService.getProfile(principal.getUserId()));
    }
}
