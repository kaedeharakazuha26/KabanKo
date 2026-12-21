package com.kabanko.service;

import com.kabanko.domain.dto.CashInRequest;
import com.kabanko.domain.dto.TransferRequest;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.exception.InsufficientBalanceException;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class TransferConcurrencyTest {

    private static final AtomicInteger MOBILE_SEQ = new AtomicInteger(0);

    @Autowired
    private CustomerBankingService customerBankingService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BankAccountRepository bankAccountRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private TransactionEntryRepository transactionEntryRepository;

    @Test
    void concurrentOppositeAndOverdraftTransfers_neverDeadlockOrProduceNegativeBalance() throws Exception {
        // Part 1: Simultaneous opposite-direction transfers A -> B and B -> A
        TestAccount accountA = createCustomerAccount("Alice", "Conc");
        TestAccount accountB = createCustomerAccount("Bob", "Conc");

        customerBankingService.cashIn(accountA.userId(), new CashInRequest(new BigDecimal("1000.00"), "seed A"));
        customerBankingService.cashIn(accountB.userId(), new CashInRequest(new BigDecimal("1000.00"), "seed B"));

        int pairs = 10;
        int totalOppositeTasks = pairs * 2;
        ExecutorService oppositePool = Executors.newFixedThreadPool(totalOppositeTasks);
        CountDownLatch oppositeReady = new CountDownLatch(totalOppositeTasks);
        CountDownLatch oppositeStart = new CountDownLatch(1);
        List<Future<?>> oppositeFutures = new ArrayList<>();

        for (int i = 0; i < pairs; i++) {
            oppositeFutures.add(oppositePool.submit(() -> {
                oppositeReady.countDown();
                oppositeStart.await();
                customerBankingService.transfer(
                        accountA.userId(),
                        new TransferRequest(accountB.accountNumber(), new BigDecimal("10.00"), "A to B")
                );
                return null;
            }));
            oppositeFutures.add(oppositePool.submit(() -> {
                oppositeReady.countDown();
                oppositeStart.await();
                customerBankingService.transfer(
                        accountB.userId(),
                        new TransferRequest(accountA.accountNumber(), new BigDecimal("10.00"), "B to A")
                );
                return null;
            }));
        }

        assertThat(oppositeReady.await(10, TimeUnit.SECONDS)).isTrue();
        oppositeStart.countDown();
        for (Future<?> future : oppositeFutures) {
            future.get(30, TimeUnit.SECONDS);
        }
        oppositePool.shutdownNow();

        BigDecimal balanceA = bankAccountRepository.findById(accountA.accountId()).orElseThrow().getBalance();
        BigDecimal balanceB = bankAccountRepository.findById(accountB.accountId()).orElseThrow().getBalance();
        assertThat(balanceA.add(balanceB)).isEqualByComparingTo("2000.00");
        assertThat(balanceA).isEqualByComparingTo("1000.00");
        assertThat(balanceB).isEqualByComparingTo("1000.00");

        // Part 2: Simultaneous overdraft / double-spend attempts from C -> D
        TestAccount accountC = createCustomerAccount("Carol", "Spend");
        TestAccount accountD = createCustomerAccount("Dan", "Recv");
        customerBankingService.cashIn(accountC.userId(), new CashInRequest(new BigDecimal("100.00"), "seed C"));

        int attempts = 10;
        ExecutorService spendPool = Executors.newFixedThreadPool(attempts);
        CountDownLatch spendReady = new CountDownLatch(attempts);
        CountDownLatch spendStart = new CountDownLatch(1);
        AtomicInteger succeeded = new AtomicInteger();
        AtomicInteger insufficient = new AtomicInteger();
        List<Future<?>> spendFutures = new ArrayList<>();

        for (int i = 0; i < attempts; i++) {
            spendFutures.add(spendPool.submit(() -> {
                spendReady.countDown();
                spendStart.await();
                try {
                    customerBankingService.transfer(
                            accountC.userId(),
                            new TransferRequest(accountD.accountNumber(), new BigDecimal("30.00"), "race")
                    );
                    succeeded.incrementAndGet();
                } catch (InsufficientBalanceException ex) {
                    insufficient.incrementAndGet();
                }
                return null;
            }));
        }

        assertThat(spendReady.await(10, TimeUnit.SECONDS)).isTrue();
        spendStart.countDown();
        for (Future<?> future : spendFutures) {
            future.get(30, TimeUnit.SECONDS);
        }
        spendPool.shutdownNow();

        BigDecimal balanceC = bankAccountRepository.findById(accountC.accountId()).orElseThrow().getBalance();
        BigDecimal balanceD = bankAccountRepository.findById(accountD.accountId()).orElseThrow().getBalance();

        assertThat(succeeded.get()).isEqualTo(3);
        assertThat(insufficient.get()).isEqualTo(7);
        assertThat(balanceC).isEqualByComparingTo("10.00");
        assertThat(balanceC.compareTo(BigDecimal.ZERO)).isGreaterThanOrEqualTo(0);
        assertThat(balanceD).isEqualByComparingTo("90.00");
        assertThat(balanceC.add(balanceD)).isEqualByComparingTo("100.00");

        long cdEntries = transactionEntryRepository.findAll().stream()
                .filter(e -> e.getAccount().getId().equals(accountC.accountId())
                        || e.getAccount().getId().equals(accountD.accountId()))
                .count();
        // 1 cash-in CREDIT for C + 3 transfer DEBITs for C + 3 transfer CREDITs for D = 7 entries
        assertThat(cdEntries).isEqualTo(7);

        long cdTransfers = transactionRepository.findAll().stream()
                .filter(t -> t.getSourceAccount() != null && t.getSourceAccount().getId().equals(accountC.accountId()))
                .count();
        assertThat(cdTransfers).isEqualTo(3);
    }

    private TestAccount createCustomerAccount(String firstName, String lastName) {
        String username = firstName.toLowerCase() + "." + UUID.randomUUID().toString().substring(0, 8);
        User user = userRepository.saveAndFlush(new User(
                username,
                "$2a$10$dummyhashdummyhashdummyhashdummyhashdummyhashdummyha",
                firstName,
                lastName,
                UserRole.CUSTOMER
        ));
        BankAccount account = bankAccountRepository.saveAndFlush(new BankAccount(
                user,
                String.format("09174%06d", MOBILE_SEQ.incrementAndGet()),
                new BigDecimal("0.00")
        ));
        return new TestAccount(user.getId(), account.getId(), account.getAccountNumber());
    }

    private record TestAccount(Long userId, Long accountId, String accountNumber) {
    }
}
