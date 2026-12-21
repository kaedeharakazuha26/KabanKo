package com.kabanko.repository;

import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    boolean existsByReferenceNumber(String referenceNumber);

    boolean existsByReversedTransactionId(Long originalTxId);

    Optional<Transaction> findByReferenceNumber(String referenceNumber);

    Optional<Transaction> findByReversedTransactionId(Long originalTxId);

    List<Transaction> findByReversedTransactionIdIn(Collection<Long> originalIds);

    List<Transaction> findByIdIn(Collection<Long> ids);

    @Query("""
            SELECT t FROM Transaction t
            LEFT JOIN FETCH t.sourceAccount sa
            LEFT JOIN FETCH sa.user su
            JOIN FETCH t.destinationAccount da
            JOIN FETCH da.user du
            WHERE t.referenceNumber = :referenceNumber
            """)
    Optional<Transaction> findByReferenceNumberWithAccounts(@Param("referenceNumber") String referenceNumber);

    @Query("""
            SELECT t FROM Transaction t
            LEFT JOIN FETCH t.sourceAccount sa
            LEFT JOIN FETCH sa.user su
            JOIN FETCH t.destinationAccount da
            JOIN FETCH da.user du
            WHERE t.referenceNumber IN :referenceNumbers
            """)
    List<Transaction> findByReferenceNumberInWithAccounts(@Param("referenceNumbers") Collection<String> referenceNumbers);

    long countByStatus(TransactionStatus status);

    @Query("""
            SELECT COALESCE(SUM(t.amount), 0)
            FROM Transaction t
            WHERE t.status = :status
              AND t.type = :type
            """)
    BigDecimal sumAmountByStatusAndType(
            @Param("status") TransactionStatus status,
            @Param("type") TransactionType type
    );

    @Query("""
            SELECT t.type AS type, t.amount AS amount, t.createdAt AS createdAt
            FROM Transaction t
            WHERE t.status = :status
              AND t.createdAt >= :startInclusive
              AND t.createdAt < :endExclusive
            """)
    List<ReportRow> findReportRows(
            @Param("status") TransactionStatus status,
            @Param("startInclusive") Instant startInclusive,
            @Param("endExclusive") Instant endExclusive
    );

    @Query(
            value = """
                    SELECT t FROM Transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user su
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user du
                    ORDER BY t.createdAt DESC, t.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(t) FROM Transaction t
                    """
    )
    Page<Transaction> findAllWithAccounts(Pageable pageable);

    @Query(
            value = """
                    SELECT t FROM Transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user su
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user du
                    WHERE t.type = :type
                    ORDER BY t.createdAt DESC, t.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(t) FROM Transaction t
                    WHERE t.type = :type
                    """
    )
    Page<Transaction> findAllByTypeWithAccounts(
            @Param("type") TransactionType type,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT t FROM Transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user su
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user du
                    WHERE LOWER(t.referenceNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(sa.accountNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(su.username) LIKE :pattern ESCAPE '\\'
                       OR LOWER(da.accountNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(du.username) LIKE :pattern ESCAPE '\\'
                    ORDER BY t.createdAt DESC, t.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(t) FROM Transaction t
                    LEFT JOIN t.sourceAccount sa
                    LEFT JOIN sa.user su
                    JOIN t.destinationAccount da
                    JOIN da.user du
                    WHERE LOWER(t.referenceNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(sa.accountNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(su.username) LIKE :pattern ESCAPE '\\'
                       OR LOWER(da.accountNumber) LIKE :pattern ESCAPE '\\'
                       OR LOWER(du.username) LIKE :pattern ESCAPE '\\'
                    """
    )
    Page<Transaction> searchWithAccounts(
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT t FROM Transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user su
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user du
                    WHERE t.type = :type
                      AND (
                          LOWER(t.referenceNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(sa.accountNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(su.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(da.accountNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(du.username) LIKE :pattern ESCAPE '\\'
                      )
                    ORDER BY t.createdAt DESC, t.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(t) FROM Transaction t
                    LEFT JOIN t.sourceAccount sa
                    LEFT JOIN sa.user su
                    JOIN t.destinationAccount da
                    JOIN da.user du
                    WHERE t.type = :type
                      AND (
                          LOWER(t.referenceNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(sa.accountNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(su.username) LIKE :pattern ESCAPE '\\'
                          OR LOWER(da.accountNumber) LIKE :pattern ESCAPE '\\'
                          OR LOWER(du.username) LIKE :pattern ESCAPE '\\'
                      )
                    """
    )
    Page<Transaction> searchByTypeWithAccounts(
            @Param("type") TransactionType type,
            @Param("pattern") String pattern,
            Pageable pageable
    );

    @Query("""
            SELECT t.id AS id,
                   t.referenceNumber AS referenceNumber,
                   t.type AS type,
                   t.status AS status,
                   t.amount AS amount,
                   sa.id AS sourceAccountId,
                   da.id AS destinationAccountId
            FROM Transaction t
            LEFT JOIN t.sourceAccount sa
            JOIN t.destinationAccount da
            WHERE t.referenceNumber = :referenceNumber
            """)
    Optional<ReversalTarget> findReversalTargetByReferenceNumber(@Param("referenceNumber") String referenceNumber);

    interface ReportRow {
        TransactionType getType();

        BigDecimal getAmount();

        Instant getCreatedAt();
    }

    interface ReversalTarget {
        Long getId();

        String getReferenceNumber();

        TransactionType getType();

        TransactionStatus getStatus();

        BigDecimal getAmount();

        Long getSourceAccountId();

        Long getDestinationAccountId();
    }
}
