package com.kabanko.repository;

import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.domain.enums.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsernameIgnoreCase(String username);

    boolean existsByUsernameIgnoreCase(String username);

    long countByRole(UserRole role);

    long countByRoleAndStatus(UserRole role, AccountStatus status);

    Optional<User> findByIdAndRole(Long id, UserRole role);

    @Query(
            value = """
                    SELECT u, a FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                    ORDER BY u.createdAt DESC, u.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(u) FROM User u
                    WHERE u.role = :role
                    """
    )
    Page<Object[]> findCustomersWithAccount(@Param("role") UserRole role, Pageable pageable);

    @Query(
            value = """
                    SELECT u, a FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                      AND u.status = :status
                    ORDER BY u.createdAt DESC, u.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(u) FROM User u
                    WHERE u.role = :role
                      AND u.status = :status
                    """
    )
    Page<Object[]> findCustomersByStatusWithAccount(
            @Param("role") UserRole role,
            @Param("status") AccountStatus status,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT u, a FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                      AND (
                          LOWER(u.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.firstName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.lastName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE :pattern ESCAPE '\\'
                          OR LOWER(a.accountNumber) LIKE :pattern ESCAPE '\\'
                      )
                    ORDER BY u.createdAt DESC, u.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(u) FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                      AND (
                          LOWER(u.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.firstName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.lastName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE :pattern ESCAPE '\\'
                          OR LOWER(a.accountNumber) LIKE :pattern ESCAPE '\\'
                      )
                    """
    )
    Page<Object[]> searchCustomersWithAccount(
            @Param("role") UserRole role,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT u, a FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                      AND u.status = :status
                      AND (
                          LOWER(u.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.firstName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.lastName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE :pattern ESCAPE '\\'
                          OR LOWER(a.accountNumber) LIKE :pattern ESCAPE '\\'
                      )
                    ORDER BY u.createdAt DESC, u.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(u) FROM User u
                    LEFT JOIN BankAccount a ON a.user = u
                    WHERE u.role = :role
                      AND u.status = :status
                      AND (
                          LOWER(u.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.firstName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(u.lastName) LIKE :pattern ESCAPE '\\'
                          OR LOWER(CONCAT(u.firstName, ' ', u.lastName)) LIKE :pattern ESCAPE '\\'
                          OR LOWER(a.accountNumber) LIKE :pattern ESCAPE '\\'
                      )
                    """
    )
    Page<Object[]> searchCustomersByStatusWithAccount(
            @Param("role") UserRole role,
            @Param("status") AccountStatus status,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.status = :status, u.tokenVersion = u.tokenVersion + 1, u.updatedAt = :updatedAt WHERE u.id = :id AND u.role = :role")
    int updateStatusAndIncrementTokenVersion(
            @Param("id") Long id,
            @Param("role") UserRole role,
            @Param("status") AccountStatus status,
            @Param("updatedAt") Instant updatedAt
    );

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.tokenVersion = u.tokenVersion + 1, u.updatedAt = :updatedAt WHERE u.id = :id")
    int incrementTokenVersion(@Param("id") Long id, @Param("updatedAt") Instant updatedAt);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE User u SET u.passwordHash = :passwordHash, u.tokenVersion = u.tokenVersion + 1, u.updatedAt = :updatedAt WHERE u.id = :id")
    int updatePasswordAndIncrementTokenVersion(
            @Param("id") Long id,
            @Param("passwordHash") String passwordHash,
            @Param("updatedAt") Instant updatedAt
    );
}
