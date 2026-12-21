package com.kabanko.service;

import com.kabanko.domain.dto.CashInRequest;
import com.kabanko.domain.dto.TransferRequest;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

/**
 * Seeds realistic sample customer accounts and starter transactions strictly in the {@code dev}
 * profile so local previews and manual testing have populated dashboards and charts immediately.
 */
@Component
@Profile("dev")
@Order(20)
public class DevDemoDataRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDemoDataRunner.class);

    public static final String DEMO_JUAN_USERNAME = "juan@kabanko.ph";
    public static final String DEMO_JUAN_PASSWORD = "Juan@1234";
    public static final String DEMO_JUAN_ACCOUNT = "09171001001";

    public static final String DEMO_MARIA_USERNAME = "maria@kabanko.ph";
    public static final String DEMO_MARIA_PASSWORD = "Maria@1234";
    public static final String DEMO_MARIA_ACCOUNT = "09172002002";

    private final UserRepository userRepository;
    private final BankAccountRepository bankAccountRepository;
    private final PasswordEncoder passwordEncoder;
    private final SecurityLogService securityLogService;
    private final CustomerBankingService customerBankingService;

    public DevDemoDataRunner(
            UserRepository userRepository,
            BankAccountRepository bankAccountRepository,
            PasswordEncoder passwordEncoder,
            SecurityLogService securityLogService,
            CustomerBankingService customerBankingService
    ) {
        this.userRepository = userRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.passwordEncoder = passwordEncoder;
        this.securityLogService = securityLogService;
        this.customerBankingService = customerBankingService;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByUsernameIgnoreCase(DEMO_JUAN_USERNAME)
                || userRepository.existsByUsernameIgnoreCase(DEMO_MARIA_USERNAME)) {
            return;
        }

        User juan = createDemoCustomer(
                DEMO_JUAN_USERNAME, DEMO_JUAN_PASSWORD, "Juan", "Dela Cruz", DEMO_JUAN_ACCOUNT, "ocean"
        );
        User maria = createDemoCustomer(
                DEMO_MARIA_USERNAME, DEMO_MARIA_PASSWORD, "Maria", "Santos", DEMO_MARIA_ACCOUNT, "peach"
        );

        customerBankingService.cashIn(
                juan.getId(),
                new CashInRequest(new BigDecimal("12480.50"), "Sweldo simulation")
        );
        customerBankingService.cashIn(
                maria.getId(),
                new CashInRequest(new BigDecimal("5000.00"), "Emergency barya fund")
        );
        customerBankingService.transfer(
                juan.getId(),
                new TransferRequest(DEMO_MARIA_ACCOUNT, new BigDecimal("1500.00"), "Ambag sa samgyup")
        );
        customerBankingService.transfer(
                maria.getId(),
                new TransferRequest(DEMO_JUAN_ACCOUNT, new BigDecimal("250.00"), "Milk tea payback")
        );

        log.info(
                "Seeded dev demo customers '{}' ({}) and '{}' ({}).",
                DEMO_JUAN_USERNAME, DEMO_JUAN_ACCOUNT, DEMO_MARIA_USERNAME, DEMO_MARIA_ACCOUNT
        );
    }

    private User createDemoCustomer(
            String username,
            String rawPassword,
            String firstName,
            String lastName,
            String accountNumber,
            String avatarId
    ) {
        User user = new User(
                username,
                passwordEncoder.encode(rawPassword),
                firstName,
                lastName,
                UserRole.CUSTOMER
        );
        user.changeAvatar(avatarId);
        user = userRepository.saveAndFlush(user);

        BankAccount account = new BankAccount(user, accountNumber, new BigDecimal("0.00"));
        bankAccountRepository.saveAndFlush(account);

        securityLogService.record(
                user, username, SecurityEventType.REGISTER, "127.0.0.1", "Dev demo account seeded."
        );
        return user;
    }
}
