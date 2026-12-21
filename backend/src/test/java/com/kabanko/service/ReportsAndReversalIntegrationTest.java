package com.kabanko.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.repository.AccountSecurityLogRepository;
import com.kabanko.repository.AdminNotificationRepository;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.ProblemReportRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReportsAndReversalIntegrationTest {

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

    @BeforeEach
    void setUp() throws Exception {
        cleanDatabase();
        adminToken = loginAs("admin", "Admin@1234");
    }

    @AfterEach
    void tearDown() {
        cleanDatabase();
    }

    private void cleanDatabase() {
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
    }

    @Test
    void registrationCreatesNewUserNotification_andAdminNotificationLifecycleWorks() throws Exception {
        CustomerSession alice = registerCustomer("Alice", "Notify", "alice.notify@example.com");

        MvcResult notifResult = mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1))
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].type").value("NEW_USER"))
                .andExpect(jsonPath("$.items[0].referenceId").value(String.valueOf(alice.userId())))
                .andExpect(jsonPath("$.items[0].read").value(false))
                .andReturn();

        long firstNotifId = objectMapper.readTree(notifResult.getResponse().getContentAsString())
                .get("items").get(0).get("id").asLong();

        // Register a second user so unreadCount becomes 2
        registerCustomer("Bob", "Notify", "bob.notify@example.com");

        mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(2))
                .andExpect(jsonPath("$.items", hasSize(2)));

        // Mark single notification read
        mockMvc.perform(patch("/api/admin/notifications/{id}/read", firstNotifId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(firstNotifId))
                .andExpect(jsonPath("$.read").value(true));

        mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(1));

        // Missing notification returns 404
        mockMvc.perform(patch("/api/admin/notifications/{id}/read", 999999L)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isNotFound());

        // Mark all read
        mockMvc.perform(post("/api/admin/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));
    }

    @Test
    void customerReportSubmission_validatesAttachedReference_triggersNotification_andAdminInboxUpdatesStatus() throws Exception {
        CustomerSession alice = registerCustomer("Alice", "Report", "alice.rep@example.com");
        CustomerSession bob = registerCustomer("Bob", "Report", "bob.rep@example.com");
        CustomerSession charlie = registerCustomer("Charlie", "Other", "charlie.rep@example.com");

        cashIn(alice.token(), "1000.00", "Seed");
        String aliceToBobRef = transfer(alice.token(), bob.accountNumber(), "250.00", "Wrong number");
        String charlieCashInRef = cashIn(charlie.token(), "300.00", "Charlie only");

        // Attaching another customer's transaction returns 400
        mockMvc.perform(post("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(alice.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "WRONG_TRANSFER",
                                  "title": "Not my transaction",
                                  "description": "Trying to attach Charlie's cash-in",
                                  "transactionReference": "%s"
                                }
                                """.formatted(charlieCashInRef)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        // Attaching nonexistent transaction returns 404
        mockMvc.perform(post("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(alice.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "MISSING_CASH_IN",
                                  "title": "Ghost receipt",
                                  "description": "Does not exist",
                                  "transactionReference": "TXN-20990101-NOPE00"
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        // Valid report with own lowercase transactionReference succeeds (normalized to uppercase)
        MvcResult createResult = mockMvc.perform(post("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(alice.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "WRONG_TRANSFER",
                                  "title": "Sent to wrong mobile number",
                                  "description": "I meant to send PHP 250 to my sister instead.",
                                  "transactionReference": "%s"
                                }
                                """.formatted(aliceToBobRef.toLowerCase())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category").value("WRONG_TRANSFER"))
                .andExpect(jsonPath("$.status").value("OPEN"))
                .andExpect(jsonPath("$.transactionReference").value(aliceToBobRef))
                .andReturn();

        long reportId = objectMapper.readTree(createResult.getResponse().getContentAsString()).get("id").asLong();

        // Customer sees own report list; Bob does not see Alice's report
        mockMvc.perform(get("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(alice.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(reportId));

        mockMvc.perform(get("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(bob.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Triggers NEW_REPORT admin notification
        mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].type").value("NEW_REPORT"))
                .andExpect(jsonPath("$.items[0].referenceId").value(String.valueOf(reportId)));

        // Open count is 1
        mockMvc.perform(get("/api/admin/reports-inbox/open-count")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openCount").value(1));

        // Admin inbox includes reporter info and attachedTransaction details
        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "OPEN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].reporterUserId").value(alice.userId()))
                .andExpect(jsonPath("$.content[0].reporterName").value("Alice Report"))
                .andExpect(jsonPath("$.content[0].reporterEmail").value("alice.rep@example.com"))
                .andExpect(jsonPath("$.content[0].reporterAccountNumber").value(alice.accountNumber()))
                .andExpect(jsonPath("$.content[0].attachedTransaction.referenceNumber").value(aliceToBobRef))
                .andExpect(jsonPath("$.content[0].attachedTransaction.type").value("TRANSFER"))
                .andExpect(jsonPath("$.content[0].attachedTransaction.amount").value(250.00))
                .andExpect(jsonPath("$.content[0].attachedTransaction.sourceAccountNumber").value(alice.accountNumber()))
                .andExpect(jsonPath("$.content[0].attachedTransaction.destinationAccountNumber").value(bob.accountNumber()))
                .andExpect(jsonPath("$.content[0].attachedTransaction.reversed").value(false));

        // Invalid status filter returns 400
        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "INVALID"))
                .andExpect(status().isBadRequest());

        // Move report to IN_REVIEW with adminNote
        mockMvc.perform(patch("/api/admin/reports-inbox/{id}", reportId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "status": "IN_REVIEW",
                                  "adminNote": "Checking account ledger."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_REVIEW"))
                .andExpect(jsonPath("$.adminNote").value("Checking account ledger."))
                .andExpect(jsonPath("$.resolvedAt").isEmpty());

        mockMvc.perform(get("/api/admin/reports-inbox/open-count")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openCount").value(0));

        // Move report to REJECTED records resolvedByUsername & resolvedAt
        mockMvc.perform(patch("/api/admin/reports-inbox/{id}", reportId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "status": "REJECTED",
                                  "adminNote": "Verified authorized transfer."
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.resolvedByUsername").value("admin"))
                .andExpect(jsonPath("$.resolvedAt").isNotEmpty());

        // Filtering by REJECTED returns the updated report; OPEN returns empty
        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "REJECTED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));

        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "OPEN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void reverseTransfer_restoresBalances_createsReversalEntries_resolvesReport_andEnforcesGuards() throws Exception {
        CustomerSession sender = registerCustomer("Juan", "Sender", "juan.rev@example.com");
        CustomerSession recipient = registerCustomer("Maria", "Recipient", "maria.rev@example.com");

        cashIn(sender.token(), "1000.00", "Salary");
        String transferRef = transfer(sender.token(), recipient.accountNumber(), "400.00", "Mistaken send");

        // Customer files report referencing the transfer
        MvcResult reportResult = mockMvc.perform(post("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "WRONG_TRANSFER",
                                  "title": "Oops wrong recipient",
                                  "description": "Please reverse this transfer.",
                                  "transactionReference": "%s"
                                }
                                """.formatted(transferRef)))
                .andExpect(status().isCreated())
                .andReturn();
        long reportId = objectMapper.readTree(reportResult.getResponse().getContentAsString()).get("id").asLong();

        // Admin reverses the transfer and links the report
        MvcResult reverseResult = mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", transferRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "reason": "Verified wrong transfer",
                                  "reportId": %d
                                }
                                """.formatted(reportId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("REVERSAL"))
                .andExpect(jsonPath("$.sourceAccountNumber").value(recipient.accountNumber()))
                .andExpect(jsonPath("$.destinationAccountNumber").value(sender.accountNumber()))
                .andExpect(jsonPath("$.amount").value(400.00))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.reversed").value(false))
                .andExpect(jsonPath("$.reversedReferenceNumber").value(transferRef))
                .andExpect(jsonPath("$.note").value(containsString(transferRef)))
                .andReturn();

        String reversalRef = objectMapper.readTree(reverseResult.getResponse().getContentAsString())
                .get("referenceNumber").asText();

        // Balances restored exactly
        BankAccount senderAcc = bankAccountRepository.findByUserId(sender.userId()).orElseThrow();
        BankAccount recipientAcc = bankAccountRepository.findByUserId(recipient.userId()).orElseThrow();
        assertThat(senderAcc.getBalance()).isEqualByComparingTo("1000.00");
        assertThat(recipientAcc.getBalance()).isEqualByComparingTo("0.00");

        // Immutable REVERSAL transaction + 2 entries (DEBIT recipient, CREDIT sender)
        Transaction originalTx = transactionRepository.findByReferenceNumber(transferRef).orElseThrow();
        Transaction reversalTx = transactionRepository.findByReferenceNumber(reversalRef).orElseThrow();
        assertThat(reversalTx.getType()).isEqualTo(TransactionType.REVERSAL);
        assertThat(reversalTx.getReversedTransactionId()).isEqualTo(originalTx.getId());

        List<TransactionEntry> entries = transactionEntryRepository.findAll().stream()
                .filter(e -> reversalTx.getId().equals(e.getTransaction().getId()))
                .toList();
        assertThat(entries).hasSize(2);
        assertThat(entries).anyMatch(e -> e.getAccount().getId().equals(recipientAcc.getId())
                && e.getEntryType() == EntryType.DEBIT
                && e.getBalanceAfter().compareTo(new BigDecimal("0.00")) == 0);
        assertThat(entries).anyMatch(e -> e.getAccount().getId().equals(senderAcc.getId())
                && e.getEntryType() == EntryType.CREDIT
                && e.getBalanceAfter().compareTo(new BigDecimal("1000.00")) == 0);

        // Linked report automatically marked RESOLVED with reversal reference
        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("status", "RESOLVED"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(reportId))
                .andExpect(jsonPath("$.content[0].adminNote").value(containsString(reversalRef)))
                .andExpect(jsonPath("$.content[0].resolvedByUsername").value("admin"))
                .andExpect(jsonPath("$.content[0].resolvedAt").isNotEmpty())
                .andExpect(jsonPath("$.content[0].attachedTransaction.reversed").value(true))
                .andExpect(jsonPath("$.content[0].attachedTransaction.reversalReferenceNumber").value(reversalRef));

        // Admin transactions endpoint marks original as reversed and supports type=REVERSAL filter
        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "TRANSFER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef))
                .andExpect(jsonPath("$.content[0].reversed").value(true))
                .andExpect(jsonPath("$.content[0].reversalReferenceNumber").value(reversalRef));

        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "REVERSAL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(reversalRef))
                .andExpect(jsonPath("$.content[0].reversedReferenceNumber").value(transferRef));

        // Customer history displays REVERSAL direction
        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].referenceNumber").value(reversalRef))
                .andExpect(jsonPath("$.content[0].direction").value("REVERSAL"));

        // Dashboard KPIs do NOT inflate cash-in or transfer volume with REVERSAL
        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalSystemBalance").value(1000.00))
                .andExpect(jsonPath("$.totalCashInVolume").value(1000.00))
                .andExpect(jsonPath("$.totalTransferVolume").value(400.00));

        // Security audit log recorded with TRANSACTION_REVERSED and admin username
        List<AccountSecurityLog> reversalLogs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> log.getEventType() == SecurityEventType.TRANSACTION_REVERSED)
                .toList();
        assertThat(reversalLogs).hasSize(1);
        assertThat(reversalLogs.get(0).getDetails()).contains("admin", transferRef, reversalRef);

        // Duplicate reversal -> 409
        mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", transferRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        // Reversing a reversal -> 400
        mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", reversalRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void reverseTransfer_insufficientRecipientBalanceOrDisabledAccount_rejectedWithZeroCorruption() throws Exception {
        CustomerSession alice = registerCustomer("Alice", "Spend", "alice.spend@example.com");
        CustomerSession bob = registerCustomer("Bob", "Spend", "bob.spend@example.com");
        CustomerSession carol = registerCustomer("Carol", "Spend", "carol.spend@example.com");

        cashIn(alice.token(), "500.00", "Seed");
        String transferRef = transfer(alice.token(), bob.accountNumber(), "500.00", "Sent to Bob");
        // Bob spends 300 to Carol, leaving only 200
        transfer(bob.token(), carol.accountNumber(), "300.00", "Spent");

        mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", transferRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Recipient has insufficient balance to reverse this transaction."));

        assertThat(bankAccountRepository.findByUserId(alice.userId()).orElseThrow().getBalance())
                .isEqualByComparingTo("0.00");
        assertThat(bankAccountRepository.findByUserId(bob.userId()).orElseThrow().getBalance())
                .isEqualByComparingTo("200.00");
        assertThat(bankAccountRepository.findByUserId(carol.userId()).orElseThrow().getBalance())
                .isEqualByComparingTo("300.00");

        // Disable Bob, then try reversing Carol's transfer -> 400 requiring active accounts
        String bobToCarolRef = transactionRepository.findAll().stream()
                .filter(tx -> tx.getType() == TransactionType.TRANSFER
                        && tx.getAmount().compareTo(new BigDecimal("300.00")) == 0)
                .findFirst().orElseThrow().getReferenceNumber();

        mockMvc.perform(patch("/api/admin/users/{userId}/status", bob.userId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "DISABLED" }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", bobToCarolRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Both accounts must be active to reverse funds. Reactivate the disabled account first."));

        assertThat(bankAccountRepository.findByUserId(bob.userId()).orElseThrow().getBalance())
                .isEqualByComparingTo("200.00");
        assertThat(bankAccountRepository.findByUserId(carol.userId()).orElseThrow().getBalance())
                .isEqualByComparingTo("300.00");
    }

    @Test
    void reverseCashIn_debitsDestination_createsSingleDebitEntry_andMarksOriginalReversed() throws Exception {
        CustomerSession customer = registerCustomer("Lito", "CashIn", "lito.ci@example.com");
        String cashInRef = cashIn(customer.token(), "750.00", "Erroneous deposit");

        MvcResult revResult = mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", cashInRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "reason": "Duplicate cash-in" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("REVERSAL"))
                .andExpect(jsonPath("$.amount").value(750.00))
                .andExpect(jsonPath("$.reversedReferenceNumber").value(cashInRef))
                .andReturn();

        String revRef = objectMapper.readTree(revResult.getResponse().getContentAsString())
                .get("referenceNumber").asText();

        BankAccount account = bankAccountRepository.findByUserId(customer.userId()).orElseThrow();
        assertThat(account.getBalance()).isEqualByComparingTo("0.00");

        Transaction reversalTx = transactionRepository.findByReferenceNumber(revRef).orElseThrow();
        List<TransactionEntry> entries = transactionEntryRepository.findAll().stream()
                .filter(e -> reversalTx.getId().equals(e.getTransaction().getId()))
                .toList();
        assertThat(entries).hasSize(1);
        assertThat(entries.get(0).getEntryType()).isEqualTo(EntryType.DEBIT);
        assertThat(entries.get(0).getBalanceAfter()).isEqualByComparingTo("0.00");

        mockMvc.perform(get("/api/admin/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .param("type", "CASH_IN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].referenceNumber").value(cashInRef))
                .andExpect(jsonPath("$.content[0].reversed").value(true))
                .andExpect(jsonPath("$.content[0].reversalReferenceNumber").value(revRef));
    }

    @Test
    void roleIsolation_blocksCustomerFromAdminEndpoints_andAdminFromCustomerReports() throws Exception {
        CustomerSession customer = registerCustomer("Nina", "Role", "nina.role@example.com");
        String cashInRef = cashIn(customer.token(), "100.00", "Role test");

        mockMvc.perform(get("/api/admin/notifications")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/admin/notifications/1/read")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/notifications/read-all")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/reports-inbox")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/reports-inbox/open-count")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/admin/reports-inbox/1")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "status": "RESOLVED" }
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/admin/transactions/{ref}/reverse", cashInRef)
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/customer/reports")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "category": "OTHER",
                                  "title": "Admin attempt",
                                  "description": "Should be forbidden"
                                }
                                """))
                .andExpect(status().isForbidden());
    }

    private CustomerSession registerCustomer(String firstName, String lastName, String email) throws Exception {
        String mobileNumber = String.format("09175%06d", MOBILE_SEQ.incrementAndGet());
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
