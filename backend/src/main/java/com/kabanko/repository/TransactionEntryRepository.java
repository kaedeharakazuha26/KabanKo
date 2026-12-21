package com.kabanko.repository;

import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface TransactionEntryRepository extends JpaRepository<TransactionEntry, Long> {

    @Query("""
            SELECT e FROM TransactionEntry e
            JOIN FETCH e.transaction t
            JOIN FETCH t.sourceAccount sa
            JOIN FETCH sa.user
            JOIN FETCH t.destinationAccount da
            JOIN FETCH da.user
            WHERE e.account.id = :accountId
              AND t.status = :status
              AND t.type = :type
            ORDER BY e.createdAt DESC, e.id DESC
            """)
    List<TransactionEntry> findCompletedTransferEntriesByAccountId(
            @Param("accountId") Long accountId,
            @Param("status") TransactionStatus status,
            @Param("type") TransactionType type,
            Pageable pageable
    );

    @Query("""
            SELECT COALESCE(SUM(e.amount), 0)
            FROM TransactionEntry e
            WHERE e.account.id = :accountId
              AND e.transaction.status = :status
              AND e.transaction.type = :type
              AND e.entryType = :entryType
            """)
    BigDecimal sumAmountByAccountAndTypeAndEntryType(
            @Param("accountId") Long accountId,
            @Param("status") TransactionStatus status,
            @Param("type") TransactionType type,
            @Param("entryType") EntryType entryType
    );

    @Query(
            value = """
                    SELECT e FROM TransactionEntry e
                    JOIN FETCH e.transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user
                    WHERE e.account.id = :accountId
                      AND t.status = :status
                    ORDER BY e.createdAt DESC, e.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(e) FROM TransactionEntry e
                    JOIN e.transaction t
                    WHERE e.account.id = :accountId
                      AND t.status = :status
                    """
    )
    Page<TransactionEntry> findCompletedHistoryByAccountId(
            @Param("accountId") Long accountId,
            @Param("status") TransactionStatus status,
            Pageable pageable
    );

    @Query(
            value = """
                    SELECT e FROM TransactionEntry e
                    JOIN FETCH e.transaction t
                    LEFT JOIN FETCH t.sourceAccount sa
                    LEFT JOIN FETCH sa.user
                    JOIN FETCH t.destinationAccount da
                    JOIN FETCH da.user
                    WHERE e.account.id = :accountId
                      AND t.status = :status
                      AND t.type = :type
                      AND e.entryType = :entryType
                    ORDER BY e.createdAt DESC, e.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(e) FROM TransactionEntry e
                    JOIN e.transaction t
                    WHERE e.account.id = :accountId
                      AND t.status = :status
                      AND t.type = :type
                      AND e.entryType = :entryType
                    """
    )
    Page<TransactionEntry> findCompletedHistoryByAccountIdAndTypeAndEntryType(
            @Param("accountId") Long accountId,
            @Param("status") TransactionStatus status,
            @Param("type") TransactionType type,
            @Param("entryType") EntryType entryType,
            Pageable pageable
    );
}
