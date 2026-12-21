package com.kabanko.service;

import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrapRunner.class);

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminUsername;
    private final String adminPassword;
    private final String adminFirstName;
    private final String adminLastName;

    public AdminBootstrapRunner(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${kabanko.admin.username:}") String adminUsername,
            @Value("${kabanko.admin.password:}") String adminPassword,
            @Value("${kabanko.admin.first-name:}") String adminFirstName,
            @Value("${kabanko.admin.last-name:}") String adminLastName
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername;
        this.adminPassword = adminPassword;
        this.adminFirstName = adminFirstName;
        this.adminLastName = adminLastName;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        requireConfigured(adminUsername, "kabanko.admin.username (ADMIN_USERNAME)");
        requireConfigured(adminPassword, "kabanko.admin.password (ADMIN_PASSWORD)");
        requireConfigured(adminFirstName, "kabanko.admin.first-name (ADMIN_FIRST_NAME)");
        requireConfigured(adminLastName, "kabanko.admin.last-name (ADMIN_LAST_NAME)");

        String normalizedUsername = adminUsername.trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByUsernameIgnoreCase(normalizedUsername).isPresent()) {
            return;
        }

        User admin = new User(
                normalizedUsername,
                passwordEncoder.encode(adminPassword),
                adminFirstName.trim(),
                adminLastName.trim(),
                UserRole.ADMIN
        );
        userRepository.save(admin);
        log.info("Bootstrapped initial KabanKo admin account '{}'.", normalizedUsername);
    }

    private static void requireConfigured(String value, String propertyName) {
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Missing required admin bootstrap property: " + propertyName);
        }
    }
}
