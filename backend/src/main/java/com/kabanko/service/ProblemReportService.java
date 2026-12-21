package com.kabanko.service;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.ProblemReport;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.ReportStatus;
import com.kabanko.dto.admin.AdminProblemReportDto;
import com.kabanko.dto.admin.AdminTransactionDto;
import com.kabanko.dto.admin.UpdateProblemReportStatusRequest;
import com.kabanko.dto.banking.CreateProblemReportRequest;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.dto.banking.ProblemReportDto;
import com.kabanko.exception.KaBankoException;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.ProblemReportRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.time.Clock;

@Service
public class ProblemReportService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ProblemReportRepository problemReportRepository;
    private final UserRepository userRepository;
    private final BankAccountRepository bankAccountRepository;
    private final TransactionRepository transactionRepository;
    private final AdminNotificationService adminNotificationService;
    private final AdminService adminService;
    private final Clock clock;

    public ProblemReportService(
            ProblemReportRepository problemReportRepository,
            UserRepository userRepository,
            BankAccountRepository bankAccountRepository,
            TransactionRepository transactionRepository,
            AdminNotificationService adminNotificationService,
            AdminService adminService,
            Clock clock
    ) {
        this.problemReportRepository = problemReportRepository;
        this.userRepository = userRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.transactionRepository = transactionRepository;
        this.adminNotificationService = adminNotificationService;
        this.adminService = adminService;
        this.clock = clock;
    }

    @Transactional
    public ProblemReportDto submitReport(Long userId, CreateProblemReportRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        BankAccount account = bankAccountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        String normalizedRef = null;
        if (request.transactionReference() != null && !request.transactionReference().isBlank()) {
            normalizedRef = request.transactionReference().trim().toUpperCase(Locale.ROOT);
            String finalRef = normalizedRef;
            Transaction tx = transactionRepository.findByReferenceNumberWithAccounts(finalRef)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Transaction reference '" + finalRef + "' was not found."
                    ));

            Long accountId = account.getId();
            boolean involvesCustomer = (tx.getSourceAccount() != null
                    && tx.getSourceAccount().getId().equals(accountId))
                    || tx.getDestinationAccount().getId().equals(accountId);
            if (!involvesCustomer) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "You can only attach transactions that belong to your account.",
                        "Hands off — that receipt belongs to someone else's kaban."
                );
            }
        }

        ProblemReport report = problemReportRepository.save(new ProblemReport(
                user,
                request.category(),
                request.title(),
                request.description(),
                normalizedRef,
                clock.instant()
        ));
        adminNotificationService.notifyNewReport(report);
        return ProblemReportDto.from(report);
    }

    @Transactional(readOnly = true)
    public List<ProblemReportDto> getCustomerReports(Long userId) {
        return problemReportRepository.findTop30ByReporterIdOrderByCreatedAtDescIdDesc(userId).stream()
                .map(ProblemReportDto::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminProblemReportDto> getAdminReports(String rawStatus, int page, int size) {
        ReportStatus statusFilter = parseStatusFilter(rawStatus);
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.min(MAX_PAGE_SIZE, Math.max(1, size)));

        Page<ProblemReport> reportPage = statusFilter == null
                ? problemReportRepository.findAllWithReporter(pageable)
                : problemReportRepository.findAllByStatusWithReporter(statusFilter, pageable);

        List<AdminProblemReportDto> content = enrichReports(reportPage.getContent());
        return PagedResponse.from(reportPage, content);
    }

    @Transactional
    public AdminProblemReportDto updateReportStatus(
            Long reportId,
            UpdateProblemReportStatusRequest request,
            String adminUsername
    ) {
        ProblemReport report = problemReportRepository.findByIdWithReporter(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Problem report not found."));

        report.updateStatus(request.status(), request.adminNote(), adminUsername, clock.instant());
        report = problemReportRepository.save(report);
        return enrichReports(List.of(report)).get(0);
    }

    @Transactional(readOnly = true)
    public long getOpenCount() {
        return problemReportRepository.countByStatus(ReportStatus.OPEN);
    }

    private List<AdminProblemReportDto> enrichReports(List<ProblemReport> reports) {
        if (reports.isEmpty()) {
            return List.of();
        }

        Set<Long> userIds = reports.stream()
                .map(report -> report.getReporter().getId())
                .collect(Collectors.toSet());
        Map<Long, String> accountNumberByUserId = new HashMap<>();
        for (BankAccount account : bankAccountRepository.findByUserIdIn(userIds)) {
            accountNumberByUserId.put(account.getUser().getId(), account.getAccountNumber());
        }

        List<String> txRefs = reports.stream()
                .map(ProblemReport::getTransactionReference)
                .filter(Objects::nonNull)
                .toList();
        Map<String, AdminTransactionDto> txByRef = adminService.buildTransactionDtoMapByReference(txRefs);

        return reports.stream()
                .map(report -> {
                    User reporter = report.getReporter();
                    AdminTransactionDto attachedTx = report.getTransactionReference() != null
                            ? txByRef.get(report.getTransactionReference())
                            : null;
                    return new AdminProblemReportDto(
                            report.getId(),
                            reporter.getId(),
                            reporter.getFullName(),
                            reporter.getUsername(),
                            accountNumberByUserId.get(reporter.getId()),
                            report.getCategory(),
                            report.getTitle(),
                            report.getDescription(),
                            report.getTransactionReference(),
                            report.getStatus(),
                            report.getAdminNote(),
                            report.getResolvedByUsername(),
                            report.getResolvedAt(),
                            report.getCreatedAt(),
                            report.getUpdatedAt(),
                            attachedTx
                    );
                })
                .toList();
    }

    private static ReportStatus parseStatusFilter(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report status filter. Allowed values: ALL, OPEN, IN_REVIEW, RESOLVED, REJECTED.",
                    "Pick a real report status — ALL, OPEN, IN_REVIEW, RESOLVED, or REJECTED."
            );
        }
        return switch (rawStatus.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> null;
            case "OPEN" -> ReportStatus.OPEN;
            case "IN_REVIEW" -> ReportStatus.IN_REVIEW;
            case "RESOLVED" -> ReportStatus.RESOLVED;
            case "REJECTED" -> ReportStatus.REJECTED;
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report status filter '" + rawStatus + "'. Allowed values: ALL, OPEN, IN_REVIEW, RESOLVED, REJECTED.",
                    "Pick a real report status — ALL, OPEN, IN_REVIEW, RESOLVED, or REJECTED."
            );
        };
    }
}
