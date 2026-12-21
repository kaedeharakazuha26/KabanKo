package com.kabanko.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.exception.InsufficientBalanceException;
import com.kabanko.exception.InvalidAmountException;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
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
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CustomerBankingIntegrationTest {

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
    private Clock appClock;

    @Test
    void cashIn_updatesBalance_createsImmutableTransactionAndCreditEntry_andUpdatesDashboardTotals() throws Exception {
        CustomerSession customer = registerCustomer("Ana", "Reyes");

        MvcResult cashInResult = mockMvc.perform(post("/api/customer/cash-in")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "amount": 1500.50,
                                  "note": "  Sweldo simulation  "
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.referenceNumber").value(matchesPattern("TXN-\\d{8}-[A-Z0-9]{6}")))
                .andExpect(jsonPath("$.type").value("CASH_IN"))
                .andExpect(jsonPath("$.amount").value(1500.50))
                .andExpect(jsonPath("$.balanceAfter").value(1500.50))
                .andExpect(jsonPath("$.counterpartyAccountNumber").value(nullValue()))
                .andExpect(jsonPath("$.counterpartyName").value("Self (Cash In)"))
                .andExpect(jsonPath("$.note").value("Sweldo simulation"))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andExpect(jsonPath("$.wittyMessage").value("Money has entered the building!"))
                .andReturn();

        String ref = objectMapper.readTree(cashInResult.getResponse().getContentAsString())
                .get("referenceNumber").asText();

        BankAccount updatedAccount = bankAccountRepository.findByAccountNumber(customer.accountNumber()).orElseThrow();
        assertThat(updatedAccount.getBalance()).isEqualByComparingTo("1500.50");

        Transaction savedTx = transactionRepository.findAll().stream()
                .filter(tx -> ref.equals(tx.getReferenceNumber()))
                .findFirst()
                .orElseThrow();
        assertThat(savedTx.getType()).isEqualTo(TransactionType.CASH_IN);
        assertThat(savedTx.getSourceAccount()).isNull();
        assertThat(savedTx.getDestinationAccount().getId()).isEqualTo(updatedAccount.getId());
        assertThat(savedTx.getAmount()).isEqualByComparingTo("1500.50");
        assertThat(savedTx.getStatus()).isEqualTo(TransactionStatus.COMPLETED);

        List<TransactionEntry> entries = transactionEntryRepository.findAll().stream()
                .filter(entry -> savedTx.getId().equals(entry.getTransaction().getId()))
                .toList();
        assertThat(entries).hasSize(1);
        assertThat(entries.get(0).getAccount().getId()).isEqualTo(updatedAccount.getId());
        assertThat(entries.get(0).getEntryType()).isEqualTo(EntryType.CREDIT);
        assertThat(entries.get(0).getAmount()).isEqualByComparingTo("1500.50");
        assertThat(entries.get(0).getBalanceAfter()).isEqualByComparingTo("1500.50");

        mockMvc.perform(get("/api/customer/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountNumber").value(customer.accountNumber()))
                .andExpect(jsonPath("$.balance").value(1500.50))
                .andExpect(jsonPath("$.accountStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.totalCashIn").value(1500.50))
                .andExpect(jsonPath("$.totalTransferredOut").value(0.00))
                .andExpect(jsonPath("$.totalReceivedIn").value(0.00))
                .andExpect(jsonPath("$.recentTransactions", hasSize(1)))
                .andExpect(jsonPath("$.recentTransactions[0].referenceNumber").value(ref))
                .andExpect(jsonPath("$.recentTransactions[0].direction").value("CASH_IN"))
                .andExpect(jsonPath("$.recentTransactions[0].counterpartyName").value("Self (Cash In)"))
                .andExpect(jsonPath("$.recentTransactions[0].balanceAfter").value(1500.50));
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-5", "0.99", "100.123", "1000000.01"})
    void cashIn_invalidAmounts_return400AndWriteNoLedgerRows(String invalidAmount) throws Exception {
        CustomerSession customer = registerCustomer("Bong", "Limits");
        long txBefore = transactionRepository.count();
        long entriesBefore = transactionEntryRepository.count();

        mockMvc.perform(post("/api/customer/cash-in")
                        .header(HttpHeaders.AUTHORIZATION, bearer(customer.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": %s, \"note\": \"bad\"}".formatted(invalidAmount)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").value(InvalidAmountException.WITTY_MESSAGE));

        assertThat(transactionRepository.count()).isEqualTo(txBefore);
        assertThat(transactionEntryRepository.count()).isEqualTo(entriesBefore);
    }

    @Test
    void lookupRecipient_validActiveAccount_returnsRecipientName_andRejectsSelfUnknownOrDisabled() throws Exception {
        CustomerSession sender = registerCustomer("Carla", "Sender");
        CustomerSession activeRecipient = registerCustomer("Diego", "Receiver");
        CustomerSession disabledRecipient = registerCustomer("Elena", "Frozen");

        User frozenUser = userRepository.findByUsernameIgnoreCase(disabledRecipient.username()).orElseThrow();
        BankAccount frozenAccount = bankAccountRepository.findByAccountNumber(disabledRecipient.accountNumber()).orElseThrow();
        frozenUser.deactivate();
        frozenAccount.deactivate();
        userRepository.saveAndFlush(frozenUser);
        bankAccountRepository.saveAndFlush(frozenAccount);

        // Valid active recipient (formatted PH mobile forms: +63 hyphenated and spaced 09)
        String formattedPlus63 = formatPlus63(activeRecipient.accountNumber());
        String spacedLocal = formatSpacedLocal(activeRecipient.accountNumber());
        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", "  " + formattedPlus63 + "  "))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountNumber").value(activeRecipient.accountNumber()))
                .andExpect(jsonPath("$.recipientName").value("Diego Receiver"));

        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", spacedLocal))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accountNumber").value(activeRecipient.accountNumber()))
                .andExpect(jsonPath("$.recipientName").value("Diego Receiver"));

        // Self-account lookup -> 400
        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", sender.accountNumber()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Unknown account -> 404
        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", "09999990000"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Disabled recipient -> 400 (distinct from sender's own 403 disabled status)
        mockMvc.perform(get("/api/customer/accounts/lookup")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("accountNumber", disabledRecipient.accountNumber()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value("Recipient account is currently disabled."));

        // Disabled sender attempting cash-in -> 403
        mockMvc.perform(post("/api/customer/cash-in")
                        .header(HttpHeaders.AUTHORIZATION, bearer(disabledRecipient.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\": 100.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.wittyMessage").value(AccountDisabledException.WITTY_MESSAGE));
    }

    @Test
    void transfer_updatesBothBalances_createsDebitAndCreditEntries_andAppearsInBothHistoriesWithFilters() throws Exception {
        CustomerSession sender = registerCustomer("Marco", "Polo");
        CustomerSession recipient = registerCustomer("Lina", "Cruz");
        CustomerSession disabledRecipient = registerCustomer("Tito", "Disabled");

        BankAccount disabledAccount = bankAccountRepository.findByAccountNumber(disabledRecipient.accountNumber()).orElseThrow();
        disabledAccount.deactivate();
        bankAccountRepository.saveAndFlush(disabledAccount);

        cashIn(sender.token(), "2000.00", "Seed funds");

        MvcResult transferResult = mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "recipientAccountNumber": "%s",
                                  "amount": 750.25,
                                  "note": "Dinner split"
                                }
                                """.formatted(formatPlus63(recipient.accountNumber()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.referenceNumber").value(matchesPattern("TXN-\\d{8}-[A-Z0-9]{6}")))
                .andExpect(jsonPath("$.type").value("TRANSFER"))
                .andExpect(jsonPath("$.amount").value(750.25))
                .andExpect(jsonPath("$.balanceAfter").value(1249.75))
                .andExpect(jsonPath("$.counterpartyAccountNumber").value(recipient.accountNumber()))
                .andExpect(jsonPath("$.counterpartyName").value("Lina Cruz"))
                .andExpect(jsonPath("$.note").value("Dinner split"))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.wittyMessage").value("Money successfully escaped your account."))
                .andReturn();

        String transferRef = objectMapper.readTree(transferResult.getResponse().getContentAsString())
                .get("referenceNumber").asText();

        BankAccount senderAccount = bankAccountRepository.findByAccountNumber(sender.accountNumber()).orElseThrow();
        BankAccount recipientAccount = bankAccountRepository.findByAccountNumber(recipient.accountNumber()).orElseThrow();
        assertThat(senderAccount.getBalance()).isEqualByComparingTo("1249.75");
        assertThat(recipientAccount.getBalance()).isEqualByComparingTo("750.25");

        Transaction savedTx = transactionRepository.findAll().stream()
                .filter(tx -> transferRef.equals(tx.getReferenceNumber()))
                .findFirst()
                .orElseThrow();
        assertThat(savedTx.getSourceAccount().getId()).isEqualTo(senderAccount.getId());
        assertThat(savedTx.getDestinationAccount().getId()).isEqualTo(recipientAccount.getId());

        List<TransactionEntry> entries = transactionEntryRepository.findAll().stream()
                .filter(e -> savedTx.getId().equals(e.getTransaction().getId()))
                .toList();
        assertThat(entries).hasSize(2);
        assertThat(entries).anySatisfy(e -> {
            assertThat(e.getAccount().getId()).isEqualTo(senderAccount.getId());
            assertThat(e.getEntryType()).isEqualTo(EntryType.DEBIT);
            assertThat(e.getBalanceAfter()).isEqualByComparingTo("1249.75");
        });
        assertThat(entries).anySatisfy(e -> {
            assertThat(e.getAccount().getId()).isEqualTo(recipientAccount.getId());
            assertThat(e.getEntryType()).isEqualTo(EntryType.CREDIT);
            assertThat(e.getBalanceAfter()).isEqualByComparingTo("750.25");
        });

        // Sender dashboard totals
        mockMvc.perform(get("/api/customer/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(1249.75))
                .andExpect(jsonPath("$.totalCashIn").value(2000.00))
                .andExpect(jsonPath("$.totalTransferredOut").value(750.25))
                .andExpect(jsonPath("$.totalReceivedIn").value(0.00))
                .andExpect(jsonPath("$.recentTransactions", hasSize(2)));

        // Recipient dashboard totals
        mockMvc.perform(get("/api/customer/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, bearer(recipient.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.balance").value(750.25))
                .andExpect(jsonPath("$.totalCashIn").value(0.00))
                .andExpect(jsonPath("$.totalTransferredOut").value(0.00))
                .andExpect(jsonPath("$.totalReceivedIn").value(750.25));

        // Sender filters: ALL, CASH_IN, OUTGOING, INCOMING
        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "ALL")
                        .param("page", "0")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef))
                .andExpect(jsonPath("$.content[0].direction").value("OUTGOING"))
                .andExpect(jsonPath("$.content[0].counterpartyAccountNumber").value(recipient.accountNumber()))
                .andExpect(jsonPath("$.content[0].counterpartyName").value("Lina Cruz"))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.first").value(true))
                .andExpect(jsonPath("$.last").value(false));

        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "CASH_IN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].direction").value("CASH_IN"));

        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "OUTGOING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef));

        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "INCOMING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)));

        // Recipient INCOMING filter
        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(recipient.token()))
                        .param("filter", "INCOMING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].referenceNumber").value(transferRef))
                .andExpect(jsonPath("$.content[0].direction").value("INCOMING"))
                .andExpect(jsonPath("$.content[0].counterpartyAccountNumber").value(sender.accountNumber()))
                .andExpect(jsonPath("$.content[0].counterpartyName").value("Marco Polo"))
                .andExpect(jsonPath("$.content[0].balanceAfter").value(750.25));

        // Blank and invalid filter -> 400
        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/customer/transactions")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .param("filter", "BOGUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        // Transfer to disabled recipient -> 400, missing recipient -> 404
        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 50.00 }
                                """.formatted(disabledRecipient.accountNumber())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Recipient account is currently disabled."));

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "09998887777", "amount": 50.00 }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void transfer_insufficientBalance_returns400WittyError_andWritesNoTransaction() throws Exception {
        CustomerSession sender = registerCustomer("Gino", "Broke");
        CustomerSession recipient = registerCustomer("Hannah", "Lucky");
        cashIn(sender.token(), "100.00", "Small deposit");

        long txBefore = transactionRepository.count();
        long entriesBefore = transactionEntryRepository.count();

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "recipientAccountNumber": "%s",
                                  "amount": 250.00,
                                  "note": "Wishful thinking"
                                }
                                """.formatted(recipient.accountNumber())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").value(InsufficientBalanceException.WITTY_MESSAGE));

        assertThat(transactionRepository.count()).isEqualTo(txBefore);
        assertThat(transactionEntryRepository.count()).isEqualTo(entriesBefore);
        assertThat(bankAccountRepository.findByAccountNumber(sender.accountNumber()).orElseThrow().getBalance())
                .isEqualByComparingTo("100.00");
        assertThat(bankAccountRepository.findByAccountNumber(recipient.accountNumber()).orElseThrow().getBalance())
                .isEqualByComparingTo("0.00");
    }

    @Test
    void transfer_selfTransfer_returns400_andWritesNoTransaction() throws Exception {
        CustomerSession sender = registerCustomer("Ivan", "Self");
        cashIn(sender.token(), "500.00", "Own funds");

        long txBefore = transactionRepository.count();
        long entriesBefore = transactionEntryRepository.count();

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "recipientAccountNumber": "%s",
                                  "amount": 50.00,
                                  "note": "Plot twist"
                                }
                                """.formatted(sender.accountNumber())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        assertThat(transactionRepository.count()).isEqualTo(txBefore);
        assertThat(transactionEntryRepository.count()).isEqualTo(entriesBefore);
        assertThat(bankAccountRepository.findByAccountNumber(sender.accountNumber()).orElseThrow().getBalance())
                .isEqualByComparingTo("500.00");
    }

    @Test
    void recentContacts_returnsDeduplicatedActiveCounterpartiesNewestFirst_andExcludesCashInAndDisabledAccounts() throws Exception {
        CustomerSession sender = registerCustomer("Sofia", "Sender");
        CustomerSession firstFriend = registerCustomer("Alex", "First");
        CustomerSession secondFriend = registerCustomer("Bea", "Second");
        CustomerSession disabledFriend = registerCustomer("Carlo", "Inactive");

        cashIn(sender.token(), "5000.00", "Seed funds");

        // Transfer to Alex first, then Bea, then Carlo (will be disabled), then Alex again (so Alex is newest with count 2).
        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 100.00, "note": "Coffee" }
                                """.formatted(firstFriend.accountNumber())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 200.00, "note": "Lunch" }
                                """.formatted(secondFriend.accountNumber())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 50.00, "note": "Before disable" }
                                """.formatted(disabledFriend.accountNumber())))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/customer/transfers")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "recipientAccountNumber": "%s", "amount": 150.00, "note": "Snack" }
                                """.formatted(firstFriend.accountNumber())))
                .andExpect(status().isOk());

        // Disable Carlo's account so it is excluded from recent contacts.
        BankAccount disabledAccount = bankAccountRepository.findByAccountNumber(disabledFriend.accountNumber()).orElseThrow();
        disabledAccount.deactivate();
        bankAccountRepository.saveAndFlush(disabledAccount);

        mockMvc.perform(get("/api/customer/contacts/recent")
                        .header(HttpHeaders.AUTHORIZATION, bearer(sender.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].accountNumber").value(firstFriend.accountNumber()))
                .andExpect(jsonPath("$[0].firstName").value("Alex"))
                .andExpect(jsonPath("$[0].fullName").value("Alex First"))
                .andExpect(jsonPath("$[0].avatarId").isNotEmpty())
                .andExpect(jsonPath("$[0].lastTransactionAt").isNotEmpty())
                .andExpect(jsonPath("$[0].transactionCount").value(2))
                .andExpect(jsonPath("$[1].accountNumber").value(secondFriend.accountNumber()))
                .andExpect(jsonPath("$[1].firstName").value("Bea"))
                .andExpect(jsonPath("$[1].fullName").value("Bea Second"))
                .andExpect(jsonPath("$[1].transactionCount").value(1));

        // Incoming transfer also makes Sofia appear in Bea's recent contacts.
        mockMvc.perform(get("/api/customer/contacts/recent")
                        .header(HttpHeaders.AUTHORIZATION, bearer(secondFriend.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].accountNumber").value(sender.accountNumber()))
                .andExpect(jsonPath("$[0].fullName").value("Sofia Sender"))
                .andExpect(jsonPath("$[0].transactionCount").value(1));
    }

    @Test
    void referenceNumber_usesAsiaManilaDateAcrossUtcMidnightBoundary() {
        assertThat(appClock.getZone()).isEqualTo(ZoneId.of("Asia/Manila"));

        TransactionRepository mockTxRepo = mock(TransactionRepository.class);
        when(mockTxRepo.existsByReferenceNumber(anyString())).thenReturn(false);

        Clock fixedManilaClock = Clock.fixed(Instant.parse("2026-12-20T16:30:00Z"), ZoneId.of("Asia/Manila"));
        ReferenceNumberGenerator generator = new ReferenceNumberGenerator(mockTxRepo, fixedManilaClock);

        String ref = generator.generateUnique();
        assertThat(ref).startsWith("TXN-20261221-");
        assertThat(ref).matches("TXN-20261221-[A-Z0-9]{6}");
    }

    private void cashIn(String token, String amount, String note) throws Exception {
        mockMvc.perform(post("/api/customer/cash-in")
                        .header(HttpHeaders.AUTHORIZATION, bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "amount": %s, "note": "%s" }
                                """.formatted(amount, note)))
                .andExpect(status().isOk());
    }

    private CustomerSession registerCustomer(String firstName, String lastName) throws Exception {
        String email = firstName.toLowerCase() + "." + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
        String mobileNumber = String.format("09172%06d", MOBILE_SEQ.incrementAndGet());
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
        return new CustomerSession(
                root.get("token").asText(),
                root.get("user").get("username").asText(),
                root.get("user").get("accountNumber").asText()
        );
    }

    private static String formatPlus63(String canonical) {
        return "+63 " + canonical.substring(1, 4) + "-" + canonical.substring(4, 7) + "-" + canonical.substring(7);
    }

    private static String formatSpacedLocal(String canonical) {
        return canonical.substring(0, 4) + " " + canonical.substring(4, 7) + " " + canonical.substring(7);
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private record CustomerSession(String token, String username, String accountNumber) {
    }
}
