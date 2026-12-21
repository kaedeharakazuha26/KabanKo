package com.kabanko.service;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.dto.auth.AuthResponse;
import com.kabanko.dto.auth.ChangePasswordRequest;
import com.kabanko.dto.auth.LoginRequest;
import com.kabanko.dto.auth.RegisterRequest;
import com.kabanko.dto.auth.UserProfileDto;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.exception.DuplicateResourceException;
import com.kabanko.exception.KaBankoException;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.UserRepository;
import com.kabanko.security.JwtService;
import com.kabanko.util.AvatarCatalog;
import com.kabanko.util.PhilippineMobileNumber;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;

@Service
public class AuthService {

    public static final String TOKEN_TYPE_BEARER = "Bearer";
    public static final String REGISTER_WITTY_MESSAGE = "Congratulations! You're officially broke with us.";
    public static final String LOGIN_SUCCESS_WITTY_MESSAGE = "Welcome back, millionaire!";
    public static final String LOGIN_FAILED_WITTY_MESSAGE = "Nice try. That's not your password.";
    public static final String LOGOUT_WITTY_MESSAGE = "Leaving already? Your money will miss you.";
    public static final String PASSWORD_CHANGED_WITTY_MESSAGE = "Fresh lock on the vault. Old keys officially retired.";
    public static final String WRONG_CURRENT_PASSWORD_WITTY_MESSAGE = "Nice try, but that's not your current password.";

    private final UserRepository userRepository;
    private final BankAccountRepository bankAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final SecurityLogService securityLogService;
    private final AdminNotificationService adminNotificationService;

    public AuthService(
            UserRepository userRepository,
            BankAccountRepository bankAccountRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            SecurityLogService securityLogService,
            AdminNotificationService adminNotificationService
    ) {
        this.userRepository = userRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.securityLogService = securityLogService;
        this.adminNotificationService = adminNotificationService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request, String ipAddress) {
        String normalizedEmail = normalizeIdentifier(request.email());
        String accountNumber = PhilippineMobileNumber.normalize(request.mobileNumber());

        if (userRepository.existsByUsernameIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("Email '" + normalizedEmail + "' is already registered.");
        }
        if (bankAccountRepository.existsByAccountNumber(accountNumber)) {
            throw new DuplicateResourceException(
                    "Mobile number '" + accountNumber + "' is already registered.",
                    "One phone number, one kaban. No cloning!"
            );
        }

        User user = new User(
                normalizedEmail,
                passwordEncoder.encode(request.password()),
                request.firstName().trim(),
                request.lastName().trim(),
                UserRole.CUSTOMER
        );
        user.changeAvatar(AvatarCatalog.randomAvatarId());

        try {
            user = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("Email '" + normalizedEmail + "' is already registered.");
        }

        BankAccount account = new BankAccount(user, accountNumber, new BigDecimal("0.00"));
        try {
            account = bankAccountRepository.saveAndFlush(account);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException(
                    "Mobile number '" + accountNumber + "' is already registered.",
                    "One phone number, one kaban. No cloning!"
            );
        }

        securityLogService.record(
                user,
                normalizedEmail,
                SecurityEventType.REGISTER,
                ipAddress,
                "Customer account registered with " + accountNumber
        );

        adminNotificationService.notifyNewUser(user);

        String token = jwtService.generateToken(user);
        return new AuthResponse(
                token,
                TOKEN_TYPE_BEARER,
                UserProfileDto.from(user, account),
                "Account registered successfully.",
                REGISTER_WITTY_MESSAGE
        );
    }

    public AuthResponse login(LoginRequest request, String ipAddress) {
        String rawIdentifier = request.username().trim();
        String normalizedIdentifier = normalizeIdentifier(rawIdentifier);
        User user = resolveUserForLogin(rawIdentifier, normalizedIdentifier);

        if (user == null || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            securityLogService.record(
                    user,
                    normalizedIdentifier,
                    SecurityEventType.LOGIN_FAILED,
                    ipAddress,
                    user == null ? "Unknown email or mobile number" : "Invalid password"
            );
            throw new KaBankoException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email, mobile number, or password.",
                    LOGIN_FAILED_WITTY_MESSAGE
            );
        }

        if (!user.isActive()) {
            securityLogService.record(
                    user,
                    user.getUsername(),
                    SecurityEventType.LOGIN_FAILED,
                    ipAddress,
                    "Account disabled"
            );
            throw new AccountDisabledException("Account is disabled.");
        }

        securityLogService.record(
                user,
                user.getUsername(),
                SecurityEventType.LOGIN_SUCCESS,
                ipAddress,
                "Login successful"
        );

        BankAccount account = bankAccountRepository.findByUserId(user.getId()).orElse(null);
        String token = jwtService.generateToken(user);
        return new AuthResponse(
                token,
                TOKEN_TYPE_BEARER,
                UserProfileDto.from(user, account),
                "Login successful.",
                LOGIN_SUCCESS_WITTY_MESSAGE
        );
    }

    private User resolveUserForLogin(String rawIdentifier, String normalizedIdentifier) {
        User byUsername = userRepository.findByUsernameIgnoreCase(normalizedIdentifier).orElse(null);
        if (byUsername != null) {
            return byUsername;
        }
        if (PhilippineMobileNumber.isValid(rawIdentifier)) {
            String normalizedMobile = PhilippineMobileNumber.normalize(rawIdentifier);
            return bankAccountRepository.findByAccountNumberWithUser(normalizedMobile)
                    .map(BankAccount::getUser)
                    .orElse(null);
        }
        return null;
    }

    @Transactional
    public UserProfileDto updateAvatar(Long userId, String rawAvatarId) {
        String avatarId = AvatarCatalog.validateOrThrow(rawAvatarId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        user.changeAvatar(avatarId);
        user = userRepository.save(user);
        BankAccount account = bankAccountRepository.findByUserId(userId).orElse(null);
        return UserProfileDto.from(user, account);
    }

    @Transactional
    public Map<String, String> logout(Long userId, String ipAddress) {
        int updated = userRepository.incrementTokenVersion(userId, Instant.now());
        if (updated == 0) {
            throw new ResourceNotFoundException("User not found.");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        securityLogService.record(
                user,
                user.getUsername(),
                SecurityEventType.LOGOUT,
                ipAddress,
                "User logged out"
        );

        return Map.of(
                "message", "Logged out successfully.",
                "wittyMessage", LOGOUT_WITTY_MESSAGE
        );
    }

    @Transactional(readOnly = true)
    public UserProfileDto getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        BankAccount account = bankAccountRepository.findByUserId(user.getId()).orElse(null);
        return UserProfileDto.from(user, account);
    }

    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest request, String ipAddress) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (!user.isActive()) {
            throw new AccountDisabledException("Account is disabled.");
        }

        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Current password is incorrect.",
                    WRONG_CURRENT_PASSWORD_WITTY_MESSAGE
            );
        }

        int updated = userRepository.updatePasswordAndIncrementTokenVersion(
                userId,
                passwordEncoder.encode(request.newPassword()),
                Instant.now()
        );
        if (updated == 0) {
            throw new ResourceNotFoundException("User not found.");
        }

        user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        securityLogService.record(
                user,
                user.getUsername(),
                SecurityEventType.PASSWORD_CHANGED,
                ipAddress,
                "Password changed and previous sessions revoked"
        );

        BankAccount account = bankAccountRepository.findByUserId(user.getId()).orElse(null);
        String freshToken = jwtService.generateToken(user);
        return new AuthResponse(
                freshToken,
                TOKEN_TYPE_BEARER,
                UserProfileDto.from(user, account),
                "Password updated successfully.",
                PASSWORD_CHANGED_WITTY_MESSAGE
        );
    }

    private static String normalizeIdentifier(String rawIdentifier) {
        return rawIdentifier.trim().toLowerCase(Locale.ROOT);
    }
}
