package com.kabanko.repository;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.enums.UserRole;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BankAccountRepository extends JpaRepository<BankAccount, Long> {

    Optional<BankAccount> findByUserId(Long userId);

    List<BankAccount> findByUserIdIn(Collection<Long> userIds);

    Optional<BankAccount> findByAccountNumber(String accountNumber);

    @Query("SELECT a FROM BankAccount a JOIN FETCH a.user WHERE a.accountNumber = :accountNumber")
    Optional<BankAccount> findByAccountNumberWithUser(@Param("accountNumber") String accountNumber);

    boolean existsByAccountNumber(String accountNumber);

    @Query("SELECT a.id FROM BankAccount a WHERE a.user.id = :userId")
    Optional<Long> findIdByUserId(@Param("userId") Long userId);

    @Query("SELECT a.id FROM BankAccount a WHERE a.accountNumber = :accountNumber")
    Optional<Long> findIdByAccountNumber(@Param("accountNumber") String accountNumber);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM BankAccount a WHERE a.id = :id")
    Optional<BankAccount> findByIdForUpdate(@Param("id") Long id);

    @Query("SELECT COALESCE(SUM(a.balance), 0) FROM BankAccount a WHERE a.user.role = :role")
    BigDecimal sumBalanceByUserRole(@Param("role") UserRole role);
}
