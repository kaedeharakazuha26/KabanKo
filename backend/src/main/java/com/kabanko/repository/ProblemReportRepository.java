package com.kabanko.repository;

import com.kabanko.domain.entity.ProblemReport;
import com.kabanko.domain.enums.ReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProblemReportRepository extends JpaRepository<ProblemReport, Long> {

    List<ProblemReport> findTop30ByReporterIdOrderByCreatedAtDescIdDesc(Long reporterId);

    long countByStatus(ReportStatus status);

    @Query("""
            SELECT r FROM ProblemReport r
            JOIN FETCH r.reporter
            WHERE r.id = :id
            """)
    Optional<ProblemReport> findByIdWithReporter(@Param("id") Long id);

    @Query(
            value = """
                    SELECT r FROM ProblemReport r
                    JOIN FETCH r.reporter
                    ORDER BY r.createdAt DESC, r.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(r) FROM ProblemReport r
                    """
    )
    Page<ProblemReport> findAllWithReporter(Pageable pageable);

    @Query(
            value = """
                    SELECT r FROM ProblemReport r
                    JOIN FETCH r.reporter
                    WHERE r.status = :status
                    ORDER BY r.createdAt DESC, r.id DESC
                    """,
            countQuery = """
                    SELECT COUNT(r) FROM ProblemReport r
                    WHERE r.status = :status
                    """
    )
    Page<ProblemReport> findAllByStatusWithReporter(
            @Param("status") ReportStatus status,
            Pageable pageable
    );
}
