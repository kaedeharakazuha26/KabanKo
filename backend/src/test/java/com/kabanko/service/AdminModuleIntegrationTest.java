package com.kabanko.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.repository.AccountSecurityLogRepository;
import com.kabanko.repository.AdminNotificationRepository;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.ProblemReportRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(AdminModuleIntegrationTest.FixedManilaClockConfig.class)
class AdminModuleIntegrationTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-21T02:00:00Z"); // 2026-12-21 10:00 Asia/Manila
    private static final ZoneId MANILA_ZONE = ZoneId.of("Asia/Manila");
    private static final AtomicInteger MOBILE_SEQ = new AtomicInteger(0);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BankAccountRepository bankAccountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private TransactionEntryRepository transactionEntryRepository;

    @Autowired
    private AccountSecurityLogRepository accountSecurityLogRepository;

    @Autowired
    private ProblemReportRepository problemReportRepository;

    @Autowired
    private AdminNotificationRepository adminNotificationRepository;

    private String adminToken;
    private Long adminUserId;

    @TestConfiguration
    static class FixedManilaClockConfig {
        @Bean
        @Primary
        Clock fixedManilaClock() {
            return Clock.fixed(FIXED_NOW, MANILA_ZONE);
        }
    }

    @BeforeEach
    void setUp() throws Exception {
        adminNotificationRepository.deleteAllInBatch();
        problemReportRepository.deleteAllInBatch();
        transactionEntryRepository.deleteAllInBatch();
        transactionRepository.deleteAllInBatch();
        accountSecurityLogRepository.deleteAllInBatch();
        bankAccountRepository.deleteAllInBatch();

        List<User> nonAdmins = userRepository.findAll().stream()
                .filter(user -> user.getRole() != UserRole.ADMIN)
                .toList();
        userRepository.deleteAllInBatch(nonAdmins);

        User admin = userRepository.findByUsernameIgnoreCase("admin").orElseThrow();
        adminUserId = admin.getId();
        adminToken = loginAs("admin", "Admin@1234");
    }

    @Test
    void adminDashboard_returnsExactUserCountsAndCompletedVolumes() throws Exception {
        CustomerSession activeOne = registerCustomer("Juan", "Cruz", "juan.dash@example.com");
        CustomerSession activeTwo = registerCustomer("Maria", "Clara", "maria.dash@example.com");
        CustomerSession disabledOne = registerCustomer("Pedro", "Frozen", "pedro.dash@example.com");

        cashIn(activeOne.token(), "1500.50", "Opening deposit");
        transfer(activeOne.token(), activeTwo.accountNumber(), "250.25", "Lunch share");
        cashIn(disabledOne.token(), "500.00", "Before timeout");

        // Disable Pedro (both user and bank account)
        User pedro = userRepository.findById(disabledOne.userId()).orElseThrow();
        BankAccount pedroAccount = bankAccountRepository.findByUserId(disabledOne.userId()).orElseThrow();
        pedro.deactivate();
        pedroAccount.deactivate();
        userRepository.saveAndFlush(pedro);
        bankAccountRepository.saveAndFlush(pedroAccount);

        // Directly insert a FAILED transaction to verify KPIs strictly filter status = COMPLETED
        BankAccount juanAccount = bankAccountRepository.findByUserId(activeOne.userId()).orElseThrow();
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-FAIL01",
                TransactionType.CASH_IN,
                null,
                juanAccount,
                new BigDecimal("9999.00"),
                TransactionStatus.FAILED,
                "Should never count in KPIs",
                FIXED_NOW
        ));

        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").value(3))
                .andExpect(jsonPath("$.activeUsers").value(2))
                .andExpect(jsonPath("$.disabledUsers").value(1))
                .andExpect(jsonPath("$.totalSystemBalance").value(2000.50))
                .andExpect(jsonPath("$.totalCashInVolume").value(2000.50))
                .andExpect(jsonPath("$.totalTransferVolume").value(250.25))
                .andExpect(jsonPath("$.totalTransactions").value(3));
    }

    @Test
    void adminUsers_searchByUsernameAndAccountNumber_filtersByStatus_andNeverExposesPasswordHash() throws Exception {
        CustomerSession alice = registerCustomer("Alice", "Santos", "alice.user@example.com");
        CustomerSession bob = registerCustomer("Bob", "Reyes", "bob.user@example.com");

        cashIn(alice.token(), "1200.00", "Seed");

        User bobUser = userRepository.findById(bob.userId()).orElseThrow();
        BankAccount bobAccount = bankAccountRepository.findByUserId(bob.userId()).orElseThrow();
        bobUser.deactivate();
        bobAccount.deactivate();
        userRepository.saveAndFlush(bobUser);
        bankAccountRepository.saveAndFlush(bobAccount);

        // All customers (admin excluded)
        MvcResult allResult = mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "ALL")
                        .param("page", "0")
                        .param("size", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.size").value(100))
                .andExpect(jsonPath("$.content", hasSize(2)))
                .andReturn();

        String allBody = allResult.getResponse().getContentAsString();
        assertThat(allBody).doesNotContain("passwordHash");
        assertThat(allBody).doesNotContain("Password123!");
        assertThat(allBody).doesNotContain("\"admin\"");

        // Search by username (case-insensitive)
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "ALICE.USER@EXAMPLE.COM"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("alice.user@example.com"))
                .andExpect(jsonPath("$.content[0].fullName").value("Alice Santos"))
                .andExpect(jsonPath("$.content[0].accountNumber").value(alice.accountNumber()))
                .andExpect(jsonPath("$.content[0].balance").value(1200.00))
                .andExpect(jsonPath("$.content[0].status").value("ACTIVE"));

        // Search by first/last name
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "reyes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("bob.user@example.com"));

        // Search by account number (case-insensitive)
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", bob.accountNumber().toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("bob.user@example.com"));

        // Filter by status
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "ACTIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("alice.user@example.com"));

        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "DISABLED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("bob.user@example.com"));

        // SQL LIKE wildcard treated literally
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        // Size floor capped to 1
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("size", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(1))
                .andExpect(jsonPath("$.content", hasSize(1)));

        // Invalid and blank status -> 400
        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "BOGUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void adminUserDetail_returnsAccountTransactionsAndSecurityLogs_withoutPasswordHash() throws Exception {
        CustomerSession customer = registerCustomer("Lina", "Detail", "lina.detail@example.com");
        User user = userRepository.findById(customer.userId()).orElseThrow();
        BankAccount account = bankAccountRepository.findByUserId(customer.userId()).orElseThrow();

        // Create 22 completed cash-in transactions to verify latest-20 cap
        for (int i = 1; i <= 22; i++) {
            cashIn(customer.token(), "10.00", "Deposit #" + i);
        }

        // Insert a FAILED transaction (must NOT appear in recentTransactions)
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-FAIL02",
                TransactionType.CASH_IN,
                null,
                account,
                new BigDecimal("500.00"),
                TransactionStatus.FAILED,
                "Ignored failed attempt",
                FIXED_NOW
        ));

        // Create 22 security logs beyond REGISTER to verify latest-20 cap
        for (int i = 1; i <= 22; i++) {
            accountSecurityLogRepository.saveAndFlush(new AccountSecurityLog(
                    user,
                    user.getUsername(),
                    SecurityEventType.LOGIN_SUCCESS,
                    "127.0.0.1",
                    "Security event #" + i
            ));
        }

        MvcResult detailResult = mockMvc.perform(get("/api/admin/users/{userId}", customer.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(customer.userId()))
                .andExpect(jsonPath("$.username").value("lina.detail@example.com"))
                .andExpect(jsonPath("$.firstName").value("Lina"))
                .andExpect(jsonPath("$.lastName").value("Detail"))
                .andExpect(jsonPath("$.fullName").value("Lina Detail"))
                .andExpect(jsonPath("$.accountNumber").value(customer.accountNumber()))
                .andExpect(jsonPath("$.balance").value(220.00))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.recentTransactions", hasSize(20)))
                .andExpect(jsonPath("$.recentTransactions[0].note").value("Deposit #22"))
                .andExpect(jsonPath("$.recentSecurityLogs", hasSize(20)))
                .andExpect(jsonPath("$.recentSecurityLogs[0].details").value("Security event #22"))
                .andReturn();

        String body = detailResult.getResponse().getContentAsString();
        assertThat(body).doesNotContain("passwordHash");
        assertThat(body).doesNotContain("Password123!");
        assertThat(body).doesNotContain("TXN-20261221-FAIL02");

        // Admin user ID and non-existent user ID return 404
        mockMvc.perform(get("/api/admin/users/{userId}", adminUserId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(get("/api/admin/users/{userId}", 999999L)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void adminDeactivateUser_syncsAccountStatus_revokesCustomerJwtImmediately_andBlocksIncomingTransfers() throws Exception {
        CustomerSession sender = registerCustomer("Marco", "Sender", "marco.send@example.com");
        CustomerSession target = registerCustomer("Nora", "Target", "nora.target@example.com");
        cashIn(sender.token(), "500.00", "Transfer seed");

        int versionBefore = userRepository.findById(target.userId()).orElseThrow().getTokenVersion();

        MvcResult patchResult = mockMvc.perform(patch("/api/admin/users/{userId}/status", target.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(target.userId()))
                .andExpect(jsonPath("$.username").value("nora.target@example.com"))
                .andExpect(jsonPath("$.status").value("DISABLED"))
                .andReturn();

        assertThat(patchResult.getResponse().getContentAsString()).doesNotContain("passwordHash");

        User updatedUser = userRepository.findById(target.userId()).orElseThrow();
        BankAccount updatedAccount = bankAccountRepository.findByUserId(target.userId()).orElseThrow();
        assertThat(updatedUser.getStatus()).isEqualTo(AccountStatus.DISABLED);
        assertThat(updatedAccount.getStatus()).isEqualTo(AccountStatus.DISABLED);
        assertThat(updatedUser.getTokenVersion()).isEqualTo(versionBefore + 1);

        List<AccountSecurityLog> logs = accountSecurityLogRepository.findTop50ByUserIdOrderByCreatedAtDescIdDesc(target.userId());
        assertThat(logs).isNotEmpty();
        assertThat(logs.get(0).getEventType()).isEqualTo(SecurityEventType.ACCOUNT_DEACTIVATED);
        assertThat(logs.get(0).getDetails()).contains("admin");

        // Customer's existing JWT is immediately blocked
        mockMvc.perform(get("/api/customer/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(target.token())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Login blocked for disabled customer
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "nora.target@example.com", "password": "Password123!" }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        // Incoming lookup & transfer blocked
        long txBefore = transactionRepository.count();
        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", target.accountNumber()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Recipient account is currently disabled."));

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 100.00, "note": "Blocked" }
                                """.formatted(target.accountNumber())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Recipient account is currently disabled."));
        assertThat(transactionRepository.count()).isEqualTo(txBefore);

        // Cannot modify admin or non-existent users
        mockMvc.perform(patch("/api/admin/users/{userId}/status", adminUserId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/admin/users/{userId}/status", 999999L)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isNotFound());

        // Missing status -> 400
        mockMvc.perform(patch("/api/admin/users/{userId}/status", target.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.status").isNotEmpty());
    }

    @Test
    void adminActivateUser_reEnablesLoginAndAccount() throws Exception {
        CustomerSession customer = registerCustomer("Omar", "Back", "omar.back@example.com");

        mockMvc.perform(patch("/api/admin/users/{userId}/status", customer.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED"));

        int versionWhileDisabled = userRepository.findById(customer.userId()).orElseThrow().getTokenVersion();

        mockMvc.perform(patch("/api/admin/users/{userId}/status", customer.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "ACTIVE" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        User reactivatedUser = userRepository.findById(customer.userId()).orElseThrow();
        BankAccount reactivatedAccount = bankAccountRepository.findByUserId(customer.userId()).orElseThrow();
        assertThat(reactivatedUser.getStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(reactivatedAccount.getStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(reactivatedUser.getTokenVersion()).isEqualTo(versionWhileDisabled + 1);

        List<AccountSecurityLog> logs = accountSecurityLogRepository.findTop50ByUserIdOrderByCreatedAtDescIdDesc(customer.userId());
        assertThat(logs.get(0).getEventType()).isEqualTo(SecurityEventType.ACCOUNT_ACTIVATED);
        assertThat(logs.get(0).getDetails()).contains("admin");

        // Old pre-deactivation JWT remains revoked (401) because tokenVersion incremented
        mockMvc.perform(get("/api/customer/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        // Fresh login succeeds and account can transact again
        String freshToken = loginAs("omar.back@example.com", "Password123!");
        cashIn(freshToken, "300.00", "Welcome back");
    }

    @Test
    void adminTransactions_searchesByReferenceAccountAndUsername_andFiltersByType() throws Exception {
        CustomerSession sender = registerCustomer("Carlo", "One", "carlo.tx@example.com");
        CustomerSession recipient = registerCustomer("Dina", "Two", "dina.tx@example.com");

        String cashInRef = cashIn(sender.token(), "1000.00", "Payday");
        String transferRef = transfer(sender.token(), recipient.accountNumber(), "400.00", "Rent split");

        // Newest first + pagination cap
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "ALL")
                        .param("size", "500"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(100))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef))
                .andExpect(jsonPath("$.content[0].type").value("TRANSFER"))
                .andExpect(jsonPath("$.content[0].sourceAccountNumber").value(sender.accountNumber()))
                .andExpect(jsonPath("$.content[0].sourceOwnerName").value("Carlo One"))
                .andExpect(jsonPath("$.content[0].destinationAccountNumber").value(recipient.accountNumber()))
                .andExpect(jsonPath("$.content[0].destinationOwnerName").value("Dina Two"))
                .andExpect(jsonPath("$.content[0].amount").value(400.00))
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.content[0].note").value("Rent split"))
                .andExpect(jsonPath("$.content[1].referenceNumber").value(cashInRef))
                .andExpect(jsonPath("$.content[1].type").value("CASH_IN"))
                .andExpect(jsonPath("$.content[1].destinationAccountNumber").value(sender.accountNumber()))
                .andExpect(jsonPath("$.content[1].destinationOwnerName").value("Carlo One"));

        // Filter by type
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "CASH_IN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(cashInRef));

        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "TRANSFER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef));

        // Search by reference number (case-insensitive)
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", cashInRef.toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(cashInRef));

        // Search by source account number
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", sender.accountNumber().toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        // Search by destination account number
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", recipient.accountNumber().toLowerCase()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef));

        // Search by source username
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "CARLO.TX@EXAMPLE.COM"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        // Search by destination username
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "DINA.TX@EXAMPLE.COM"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef));

        // LIKE wildcard treated literally
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("search", "%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        // Invalid / blank type -> 400
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "WIRE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void adminReports_dailyBucketsUseAsiaManilaTimezone_andMonthlyReturns12Buckets() throws Exception {
        CustomerSession alice = registerCustomer("Elena", "Report", "elena.rep@example.com");
        CustomerSession bob = registerCustomer("Frank", "Report", "frank.rep@example.com");
        BankAccount aliceAcc = bankAccountRepository.findByUserId(alice.userId()).orElseThrow();
        BankAccount bobAcc = bankAccountRepository.findByUserId(bob.userId()).orElseThrow();

        // 2026-12-20T16:30:00Z == 2026-12-21T00:30:00+08:00 (Asia/Manila -> 2026-12-21)
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-MANILA",
                TransactionType.CASH_IN,
                null,
                aliceAcc,
                new BigDecimal("1000.00"),
                TransactionStatus.COMPLETED,
                "After Manila midnight",
                Instant.parse("2026-12-20T16:30:00Z")
        ));

        // 2026-12-20T15:59:59Z == 2026-12-20T23:59:59+08:00 (Asia/Manila -> 2026-12-20)
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261220-PREV01",
                TransactionType.TRANSFER,
                aliceAcc,
                bobAcc,
                new BigDecimal("250.50"),
                TransactionStatus.COMPLETED,
                "Before Manila midnight",
                Instant.parse("2026-12-20T15:59:59Z")
        ));

        // FAILED row on 2026-12-21 must be excluded from both daily and monthly reports
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-FAIL03",
                TransactionType.CASH_IN,
                null,
                aliceAcc,
                new BigDecimal("5000.00"),
                TransactionStatus.FAILED,
                "Must be excluded",
                Instant.parse("2026-12-21T01:00:00Z")
        ));

        // Outside 14-day window (2026-12-08..2026-12-21), inside 2026-12 monthly bucket
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261207-EARLY1",
                TransactionType.CASH_IN,
                null,
                aliceAcc,
                new BigDecimal("400.00"),
                TransactionStatus.COMPLETED,
                "Earlier in December",
                Instant.parse("2026-12-07T15:59:59Z")
        ));

        // Earlier month inside 12-month window (2026-01..2026-12)
        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20260115-JAN001",
                TransactionType.CASH_IN,
                null,
                bobAcc,
                new BigDecimal("750.25"),
                TransactionStatus.COMPLETED,
                "January deposit",
                Instant.parse("2026-01-15T04:00:00Z")
        ));

        // Daily report: 14 zero-filled buckets (2026-12-08 .. 2026-12-21)
        MvcResult dailyResult = mockMvc.perform(get("/api/admin/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("period", "daily"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("daily"))
                .andExpect(jsonPath("$.timezone").value("Asia/Manila"))
                .andExpect(jsonPath("$.buckets", hasSize(14)))
                .andExpect(jsonPath("$.buckets[0].label").value("2026-12-08"))
                .andExpect(jsonPath("$.buckets[0].transactionCount").value(0))
                .andExpect(jsonPath("$.buckets[0].cashInVolume").value(0.00))
                .andExpect(jsonPath("$.buckets[0].transferVolume").value(0.00))
                .andExpect(jsonPath("$.buckets[13].label").value("2026-12-21"))
                .andReturn();

        JsonNode dailyBuckets = objectMapper.readTree(dailyResult.getResponse().getContentAsString()).get("buckets");
        JsonNode dec21 = findBucket(dailyBuckets, "2026-12-21");
        JsonNode dec20 = findBucket(dailyBuckets, "2026-12-20");
        assertThat(dec21.get("transactionCount").asInt()).isEqualTo(1);
        assertThat(dec21.get("cashInVolume").decimalValue()).isEqualByComparingTo("1000.00");
        assertThat(dec21.get("transferVolume").decimalValue()).isEqualByComparingTo("0.00");

        assertThat(dec20.get("transactionCount").asInt()).isEqualTo(1);
        assertThat(dec20.get("cashInVolume").decimalValue()).isEqualByComparingTo("0.00");
        assertThat(dec20.get("transferVolume").decimalValue()).isEqualByComparingTo("250.50");

        // Monthly report: 12 zero-filled buckets (2026-01 .. 2026-12)
        MvcResult monthlyResult = mockMvc.perform(get("/api/admin/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("period", "monthly"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.period").value("monthly"))
                .andExpect(jsonPath("$.timezone").value("Asia/Manila"))
                .andExpect(jsonPath("$.buckets", hasSize(12)))
                .andExpect(jsonPath("$.buckets[0].label").value("2026-01"))
                .andExpect(jsonPath("$.buckets[11].label").value("2026-12"))
                .andReturn();

        JsonNode monthlyBuckets = objectMapper.readTree(monthlyResult.getResponse().getContentAsString()).get("buckets");
        JsonNode jan = findBucket(monthlyBuckets, "2026-01");
        JsonNode feb = findBucket(monthlyBuckets, "2026-02");
        JsonNode dec = findBucket(monthlyBuckets, "2026-12");

        assertThat(jan.get("transactionCount").asInt()).isEqualTo(1);
        assertThat(jan.get("cashInVolume").decimalValue()).isEqualByComparingTo("750.25");
        assertThat(jan.get("transferVolume").decimalValue()).isEqualByComparingTo("0.00");

        assertThat(feb.get("transactionCount").asInt()).isEqualTo(0);
        assertThat(feb.get("cashInVolume").decimalValue()).isEqualByComparingTo("0.00");
        assertThat(feb.get("transferVolume").decimalValue()).isEqualByComparingTo("0.00");

        assertThat(dec.get("transactionCount").asInt()).isEqualTo(3);
        assertThat(dec.get("cashInVolume").decimalValue()).isEqualByComparingTo("1400.00");
        assertThat(dec.get("transferVolume").decimalValue()).isEqualByComparingTo("250.50");

        // Invalid / blank period -> 400
        mockMvc.perform(get("/api/admin/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("period", "weekly"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/admin/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("period", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void customerCallingAdminEndpoints_receives403() throws Exception {
        CustomerSession customer = registerCustomer("Gina", "Customer", "gina.cust@example.com");

        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(get("/api/admin/users")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(get("/api/admin/users/{userId}", customer.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(patch("/api/admin/users/{userId}/status", customer.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(get("/api/admin/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token()))
                        .param("period", "daily"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Unauthenticated call -> 401
        mockMvc.perform(get("/api/admin/dashboard"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    private JsonNode findBucket(JsonNode buckets, String label) {
        for (JsonNode bucket : buckets) {
            if (label.equals(bucket.get("label").asText())) {
                return bucket;
            }
        }
        throw new AssertionError("Bucket not found: " + label);
    }

    private CustomerSession registerCustomer(String firstName, String lastName, String email) throws Exception {
        String mobileNumber = String.format("09173%06d", MOBILE_SEQ.incrementAndGet());
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "%s",
                                  "lastName": "%s",
                                  "email": "%s",
                                  "mobileNumber": "%s",
                                  "password": "Password123!"
                                }
                                """.formatted(firstName, lastName, email, mobileNumber)))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        JsonNode user = root.get("user");
        return new CustomerSession(
                root.get("token").asText(),
                user.get("id").asLong(),
                user.get("username").asText(),
                user.get("accountNumber").asText()
        );
    }

    private String loginAs(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "%s", "password": "%s" }
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    private String cashIn(String token, String amount, String note) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/customer/cash-in")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": %s, "note": "%s" }
                                """.formatted(amount, note)))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("referenceNumber").asText();
    }

    private String transfer(String token, String recipientAccountNumber, String amount, String note) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "recipientAccountNumber": "%s",
                                  "amount": %s,
                                  "note": "%s"
                                }
                                """.formatted(recipientAccountNumber, amount, note)))
                .andExpect(status().isOk())
                .andReturn();

        return objectMapper.readTree(result.getResponse().getContentAsString()).get("referenceNumber").asText();
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private record CustomerSession(String token, Long userId, String username, String accountNumber) {
    }
}
