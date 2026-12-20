package com.kabanko.repository;

import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.domain.enums.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class SchemaAndRepositoryTest {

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
    private TestEntityManager entityManager;

    @Test
    void persistsAllFiveEntitiesAndSupportsLookupsAndPessimisticLock() {
        User user = userRepository.saveAndFlush(
                new User("maria", "bcrypt-hash", "Maria", "Santos", UserRole.CUSTOMER)
        );
        BankAccount account = bankAccountRepository.saveAndFlush(
                new BankAccount(user, "KBK-1000-2000", new BigDecimal("0.00"))
        );

        account.deposit(new BigDecimal("500.00"));
        bankAccountRepository.saveAndFlush(account);

        Instant now = Instant.now();
        Transaction txn = transactionRepository.saveAndFlush(
                new Transaction(
                        "TXN-20261221-ABCDEF",
                        TransactionType.CASH_IN,
                        null,
                        account,
                        new BigDecimal("500.00"),
                        TransactionStatus.COMPLETED,
                        "Initial cash in",
                        now
                )
        );
        TransactionEntry entry = transactionEntryRepository.saveAndFlush(
                new TransactionEntry(
                        txn,
                        account,
                        EntryType.CREDIT,
                        new BigDecimal("500.00"),
                        new BigDecimal("500.00"),
                        now
                )
        );
        AccountSecurityLog securityLog = accountSecurityLogRepository.saveAndFlush(
                new AccountSecurityLog(
                        user,
                        "maria",
                        SecurityEventType.REGISTER,
                        "127.0.0.1",
                        "Customer registered"
                )
        );

        entityManager.flush();
        entityManager.clear();

        assertThat(userRepository.findByUsernameIgnoreCase("MARIA")).isPresent();
        assertThat(userRepository.existsByUsernameIgnoreCase("Maria")).isTrue();
        assertThat(bankAccountRepository.findByUserId(user.getId())).isPresent();
        assertThat(bankAccountRepository.findByAccountNumber("KBK-1000-2000")).isPresent();
        assertThat(bankAccountRepository.existsByAccountNumber("KBK-1000-2000")).isTrue();

        Optional<BankAccount> locked = bankAccountRepository.findByIdForUpdate(account.getId());
        assertThat(locked).isPresent();
        assertThat(locked.get().getBalance()).isEqualByComparingTo("500.00");

        assertThat(transactionRepository.findById(txn.getId())).isPresent();
        assertThat(transactionEntryRepository.findById(entry.getId())).isPresent();
        assertThat(accountSecurityLogRepository.findById(securityLog.getId())).isPresent();
    }

    @Test
    void enforcesUniqueAccountNumberConstraint() {
        User firstUser = userRepository.saveAndFlush(
                new User("user1", "hash1", "First", "User", UserRole.CUSTOMER)
        );
        User secondUser = userRepository.saveAndFlush(
                new User("user2", "hash2", "Second", "User", UserRole.CUSTOMER)
        );

        bankAccountRepository.saveAndFlush(
                new BankAccount(firstUser, "KBK-9999-0001", new BigDecimal("0.00"))
        );

        assertThatThrownBy(() -> bankAccountRepository.saveAndFlush(
                new BankAccount(secondUser, "KBK-9999-0001", new BigDecimal("0.00"))
        )).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void enforcesUniqueReferenceNumberConstraint() {
        User user = userRepository.saveAndFlush(
                new User("refuser", "hash", "Ref", "User", UserRole.CUSTOMER)
        );
        BankAccount account = bankAccountRepository.saveAndFlush(
                new BankAccount(user, "KBK-7777-8888", new BigDecimal("100.00"))
        );
        Instant now = Instant.now();

        transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-DUP001",
                TransactionType.CASH_IN,
                null,
                account,
                new BigDecimal("50.00"),
                TransactionStatus.COMPLETED,
                "First",
                now
        ));

        assertThatThrownBy(() -> transactionRepository.saveAndFlush(new Transaction(
                "TXN-20261221-DUP001",
                TransactionType.CASH_IN,
                null,
                account,
                new BigDecimal("25.00"),
                TransactionStatus.COMPLETED,
                "Duplicate",
                now
        ))).isInstanceOf(DataIntegrityViolationException.class);
    }
}
