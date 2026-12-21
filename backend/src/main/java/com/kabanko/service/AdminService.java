package com.kabanko.service;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.ProblemReport;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.ReportStatus;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.dto.admin.AdminDashboardResponse;
import com.kabanko.dto.admin.AdminReportResponse;
import com.kabanko.dto.admin.AdminTransactionDto;
import com.kabanko.dto.admin.AdminUserDetailDto;
import com.kabanko.dto.admin.AdminUserSummaryDto;
import com.kabanko.dto.admin.ReportBucketDto;
import com.kabanko.dto.admin.ReverseTransactionRequest;
import com.kabanko.dto.admin.UpdateUserStatusRequest;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.dto.banking.TransactionHistoryItemDto;
import com.kabanko.exception.DuplicateResourceException;
import com.kabanko.exception.KaBankoException;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.AccountSecurityLogRepository;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.ProblemReportRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private static final int RECENT_ITEMS_LIMIT = 20;
    private static final int MAX_PAGE_SIZE = 100;
    private static final int DAILY_REPORT_DAYS = 14;
    private static final int MONTHLY_REPORT_MONTHS = 12;
    private static final BigDecimal ZERO_PHP = new BigDecimal("0.00");
    private static final DateTimeFormatter DAILY_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter MONTHLY_FORMAT = DateTimeFormatter.ofPattern("yyyy-MM");

    private final UserRepository userRepository;
    private final BankAccountRepository bankAccountRepository;
    private final TransactionRepository transactionRepository;
    private final TransactionEntryRepository transactionEntryRepository;
    private final AccountSecurityLogRepository securityLogRepository;
    private final ProblemReportRepository problemReportRepository;
    private final SecurityLogService securityLogService;
    private final ReferenceNumberGenerator referenceNumberGenerator;
    private final Clock clock;

    public AdminService(
            UserRepository userRepository,
            BankAccountRepository bankAccountRepository,
            TransactionRepository transactionRepository,
            TransactionEntryRepository transactionEntryRepository,
            AccountSecurityLogRepository securityLogRepository,
            ProblemReportRepository problemReportRepository,
            SecurityLogService securityLogService,
            ReferenceNumberGenerator referenceNumberGenerator,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.transactionRepository = transactionRepository;
        this.transactionEntryRepository = transactionEntryRepository;
        this.securityLogRepository = securityLogRepository;
        this.problemReportRepository = problemReportRepository;
        this.securityLogService = securityLogService;
        this.referenceNumberGenerator = referenceNumberGenerator;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AdminDashboardResponse getDashboard() {
        long totalUsers = userRepository.countByRole(UserRole.CUSTOMER);
        long activeUsers = userRepository.countByRoleAndStatus(UserRole.CUSTOMER, AccountStatus.ACTIVE);
        long disabledUsers = userRepository.countByRoleAndStatus(UserRole.CUSTOMER, AccountStatus.DISABLED);

        BigDecimal totalSystemBalance = normalizeMoney(bankAccountRepository.sumBalanceByUserRole(UserRole.CUSTOMER));
        BigDecimal totalCashInVolume = normalizeMoney(
                transactionRepository.sumAmountByStatusAndType(TransactionStatus.COMPLETED, TransactionType.CASH_IN)
        );
        BigDecimal totalTransferVolume = normalizeMoney(
                transactionRepository.sumAmountByStatusAndType(TransactionStatus.COMPLETED, TransactionType.TRANSFER)
        );
        long totalTransactions = transactionRepository.countByStatus(TransactionStatus.COMPLETED);

        return new AdminDashboardResponse(
                totalUsers,
                activeUsers,
                disabledUsers,
                totalSystemBalance,
                totalCashInVolume,
                totalTransferVolume,
                totalTransactions
        );
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminUserSummaryDto> getUsers(String search, String rawStatus, int page, int size) {
        AccountStatus statusFilter = parseStatusFilter(rawStatus);
        String trimmedSearch = search == null ? "" : search.trim();
        Pageable pageable = PageRequest.of(Math.max(0, page), clampPageSize(size));

        Page<Object[]> userPage;
        if (trimmedSearch.isEmpty()) {
            userPage = statusFilter == null
                    ? userRepository.findCustomersWithAccount(UserRole.CUSTOMER, pageable)
                    : userRepository.findCustomersByStatusWithAccount(UserRole.CUSTOMER, statusFilter, pageable);
        } else {
            String pattern = toLikePattern(trimmedSearch);
            userPage = statusFilter == null
                    ? userRepository.searchCustomersWithAccount(UserRole.CUSTOMER, pattern, pageable)
                    : userRepository.searchCustomersByStatusWithAccount(UserRole.CUSTOMER, statusFilter, pattern, pageable);
        }

        List<AdminUserSummaryDto> content = userPage.getContent().stream()
                .map(row -> toUserSummary((User) row[0], (BankAccount) row[1]))
                .toList();
        return PagedResponse.from(userPage, content);
    }

    @Transactional(readOnly = true)
    public AdminUserDetailDto getUserDetail(Long userId) {
        User user = userRepository.findByIdAndRole(userId, UserRole.CUSTOMER)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found."));

        BankAccount account = bankAccountRepository.findByUserId(userId).orElse(null);

        List<TransactionHistoryItemDto> recentTransactions = account == null
                ? List.of()
                : transactionEntryRepository.findCompletedHistoryByAccountId(
                        account.getId(),
                        TransactionStatus.COMPLETED,
                        PageRequest.of(0, RECENT_ITEMS_LIMIT)
                )
                .getContent()
                .stream()
                .map(CustomerBankingService::toHistoryItem)
                .toList();

        List<SecurityLogDto> recentSecurityLogs = securityLogRepository
                .findTop20ByUserIdOrderByCreatedAtDescIdDesc(userId)
                .stream()
                .map(SecurityLogDto::from)
                .toList();

        return new AdminUserDetailDto(
                user.getId(),
                user.getUsername(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                account != null ? account.getAccountNumber() : null,
                account != null ? normalizeMoney(account.getBalance()) : null,
                user.getStatus(),
                user.getCreatedAt(),
                recentTransactions,
                recentSecurityLogs
        );
    }

    @Transactional
    public AdminUserSummaryDto updateUserStatus(
            Long userId,
            UpdateUserStatusRequest request,
            String adminUsername,
            String clientIp
    ) {
        userRepository.findByIdAndRole(userId, UserRole.CUSTOMER)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found."));

        AccountStatus targetStatus = request.status();
        Long accountId = bankAccountRepository.findIdByUserId(userId).orElse(null);

        // Lock and flush the bank account before the modifying JPQL clears the persistence context.
        if (accountId != null) {
            BankAccount account = bankAccountRepository.findByIdForUpdate(accountId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));
            if (targetStatus == AccountStatus.ACTIVE) {
                account.activate();
            } else {
                account.deactivate();
            }
            bankAccountRepository.saveAndFlush(account);
        }

        // Atomic SQL increment prevents lost-update races against concurrent logout/password changes.
        int updated = userRepository.updateStatusAndIncrementTokenVersion(
                userId, UserRole.CUSTOMER, targetStatus, clock.instant()
        );
        if (updated == 0) {
            throw new ResourceNotFoundException("Customer not found.");
        }

        User updatedUser = userRepository.findByIdAndRole(userId, UserRole.CUSTOMER)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found."));
        BankAccount updatedAccount = bankAccountRepository.findByUserId(userId).orElse(null);

        SecurityEventType eventType = targetStatus == AccountStatus.ACTIVE
                ? SecurityEventType.ACCOUNT_ACTIVATED
                : SecurityEventType.ACCOUNT_DEACTIVATED;
        String action = targetStatus == AccountStatus.ACTIVE ? "activated" : "deactivated";
        String details = "Account " + action + " by admin '" + adminUsername + "'.";
        securityLogService.record(updatedUser, updatedUser.getUsername(), eventType, clientIp, details);

        return toUserSummary(updatedUser, updatedAccount);
    }

    @Transactional(readOnly = true)
    public PagedResponse<AdminTransactionDto> getTransactions(String search, String rawType, int page, int size) {
        TransactionType typeFilter = parseTypeFilter(rawType);
        String trimmedSearch = search == null ? "" : search.trim();
        Pageable pageable = PageRequest.of(Math.max(0, page), clampPageSize(size));

        Page<Transaction> txPage;
        if (trimmedSearch.isEmpty()) {
            txPage = typeFilter == null
                    ? transactionRepository.findAllWithAccounts(pageable)
                    : transactionRepository.findAllByTypeWithAccounts(typeFilter, pageable);
        } else {
            String pattern = toLikePattern(trimmedSearch);
            txPage = typeFilter == null
                    ? transactionRepository.searchWithAccounts(pattern, pageable)
                    : transactionRepository.searchByTypeWithAccounts(typeFilter, pattern, pageable);
        }

        List<AdminTransactionDto> content = mapTransactions(txPage.getContent());
        return PagedResponse.from(txPage, content);
    }

    @Transactional
    public AdminTransactionDto reverseTransaction(
            String rawReferenceNumber,
            ReverseTransactionRequest request,
            String adminUsername,
            String clientIp
    ) {
        String normalizedRef = rawReferenceNumber == null ? "" : rawReferenceNumber.trim().toUpperCase(Locale.ROOT);
        if (normalizedRef.isEmpty()) {
            throw new ResourceNotFoundException("Transaction not found.");
        }

        // Load only scalar IDs so BankAccount rows are never cached stale before FOR UPDATE.
        TransactionRepository.ReversalTarget target = transactionRepository
                .findReversalTargetByReferenceNumber(normalizedRef)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction '" + normalizedRef + "' not found."));

        if (target.getType() == TransactionType.REVERSAL) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Cannot reverse a reversal transaction.",
                    "Whoa there — reversing a reversal is how time paradoxes start."
            );
        }
        if (target.getStatus() != TransactionStatus.COMPLETED) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Only completed transactions can be reversed.",
                    "Nothing settled here, so there is nothing to unwind."
            );
        }
        if (transactionRepository.existsByReversedTransactionId(target.getId())) {
            throw new DuplicateResourceException(
                    "Transaction '" + target.getReferenceNumber() + "' has already been reversed.",
                    "Already undone once — no double refunds allowed."
            );
        }

        String cleanReason = normalizeOptional(request != null ? request.reason() : null);
        Long reportId = request != null ? request.reportId() : null;
        BigDecimal amount = normalizeMoney(target.getAmount());
        String reversalRef = referenceNumberGenerator.generateUnique();
        String reversalNote = truncate(
                "Reversal of " + target.getReferenceNumber() + (cleanReason != null ? ": " + cleanReason : ""),
                200
        );
        Instant now = clock.instant();

        Transaction reversalTx;
        if (target.getType() == TransactionType.TRANSFER) {
            Long senderId = target.getSourceAccountId();
            Long recipientId = target.getDestinationAccountId();
            if (senderId == null || recipientId == null) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Transfer is missing source or destination account.",
                        "This transfer slip is incomplete and cannot be reversed."
                );
            }

            // Lock in ascending account ID order to match transfer locking and eliminate deadlocks.
            Long firstId = senderId < recipientId ? senderId : recipientId;
            Long secondId = senderId < recipientId ? recipientId : senderId;

            BankAccount firstLocked = bankAccountRepository.findByIdForUpdate(firstId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));
            BankAccount secondLocked = senderId.equals(recipientId)
                    ? firstLocked
                    : bankAccountRepository.findByIdForUpdate(secondId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

            BankAccount sender = firstId.equals(senderId) ? firstLocked : secondLocked;
            BankAccount recipient = firstId.equals(recipientId) ? firstLocked : secondLocked;

            // Re-check after acquiring locks to guard against concurrent reversal requests.
            if (transactionRepository.existsByReversedTransactionId(target.getId())) {
                throw new DuplicateResourceException(
                        "Transaction '" + target.getReferenceNumber() + "' has already been reversed.",
                        "Already undone once — no double refunds allowed."
                );
            }

            if (!sender.isActive() || !sender.getUser().isActive()
                    || !recipient.isActive() || !recipient.getUser().isActive()) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Both accounts must be active to reverse funds. Reactivate the disabled account first.",
                        "One of those accounts is on timeout — wake it up before moving funds back."
                );
            }
            if (recipient.getBalance().compareTo(amount) < 0) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Recipient has insufficient balance to reverse this transaction.",
                        "Too late — the recipient already spent it."
                );
            }

            recipient.withdraw(amount);
            sender.deposit(amount);
            bankAccountRepository.saveAndFlush(recipient);
            bankAccountRepository.saveAndFlush(sender);

            reversalTx = persistReversalTransaction(new Transaction(
                    reversalRef,
                    TransactionType.REVERSAL,
                    recipient,
                    sender,
                    amount,
                    TransactionStatus.COMPLETED,
                    reversalNote,
                    now,
                    target.getId()
            ), target.getReferenceNumber());

            transactionEntryRepository.save(new TransactionEntry(
                    reversalTx,
                    recipient,
                    EntryType.DEBIT,
                    amount,
                    normalizeMoney(recipient.getBalance()),
                    now
            ));
            transactionEntryRepository.save(new TransactionEntry(
                    reversalTx,
                    sender,
                    EntryType.CREDIT,
                    amount,
                    normalizeMoney(sender.getBalance()),
                    now
            ));
        } else if (target.getType() == TransactionType.CASH_IN) {
            Long destinationId = target.getDestinationAccountId();
            BankAccount destination = bankAccountRepository.findByIdForUpdate(destinationId)
                    .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

            if (transactionRepository.existsByReversedTransactionId(target.getId())) {
                throw new DuplicateResourceException(
                        "Transaction '" + target.getReferenceNumber() + "' has already been reversed.",
                        "Already undone once — no double refunds allowed."
                );
            }

            if (!destination.isActive() || !destination.getUser().isActive()) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Account must be active to reverse funds. Reactivate the disabled account first.",
                        "That account is on timeout — reactivate it before reversing cash-in."
                );
            }
            if (destination.getBalance().compareTo(amount) < 0) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Account has insufficient balance to reverse this cash-in.",
                        "Cannot pull back cash that is no longer in the vault."
                );
            }

            destination.withdraw(amount);
            bankAccountRepository.saveAndFlush(destination);

            reversalTx = persistReversalTransaction(new Transaction(
                    reversalRef,
                    TransactionType.REVERSAL,
                    destination,
                    destination,
                    amount,
                    TransactionStatus.COMPLETED,
                    reversalNote,
                    now,
                    target.getId()
            ), target.getReferenceNumber());

            transactionEntryRepository.save(new TransactionEntry(
                    reversalTx,
                    destination,
                    EntryType.DEBIT,
                    amount,
                    normalizeMoney(destination.getBalance()),
                    now
            ));
        } else {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported transaction type for reversal.",
                    "That transaction type cannot be reversed."
            );
        }

        if (reportId != null) {
            ProblemReport report = problemReportRepository.findById(reportId)
                    .orElseThrow(() -> new ResourceNotFoundException("Problem report not found."));
            if (report.getTransactionReference() != null
                    && !report.getTransactionReference().equalsIgnoreCase(target.getReferenceNumber())) {
                throw new KaBankoException(
                        HttpStatus.BAD_REQUEST,
                        "Linked report references a different transaction.",
                        "Make sure you are reversing the exact receipt attached to that report."
                );
            }
            String resolutionNote = truncate(
                    "Reversed via " + reversalRef + (cleanReason != null ? " — " + cleanReason : ""),
                    1000
            );
            report.updateStatus(ReportStatus.RESOLVED, resolutionNote, adminUsername, now);
            problemReportRepository.save(report);
        }

        User adminUser = userRepository.findByUsernameIgnoreCase(adminUsername).orElse(null);
        String details = truncate(
                "Reversed " + target.getReferenceNumber() + " via " + reversalRef
                        + " (PHP " + amount.toPlainString() + ") by admin '" + adminUsername + "'"
                        + (cleanReason != null ? ". Reason: " + cleanReason : "."),
                500
        );
        securityLogService.record(
                adminUser,
                adminUsername,
                SecurityEventType.TRANSACTION_REVERSED,
                clientIp,
                details
        );

        return toAdminTransaction(reversalTx, false, null, target.getReferenceNumber());
    }

    @Transactional(readOnly = true)
    public Map<String, AdminTransactionDto> buildTransactionDtoMapByReference(Collection<String> references) {
        Set<String> cleanRefs = references.stream()
                .filter(Objects::nonNull)
                .map(ref -> ref.trim().toUpperCase(Locale.ROOT))
                .filter(ref -> !ref.isEmpty())
                .collect(Collectors.toSet());
        if (cleanRefs.isEmpty()) {
            return Map.of();
        }
        List<Transaction> transactions = transactionRepository.findByReferenceNumberInWithAccounts(cleanRefs);
        List<AdminTransactionDto> dtos = mapTransactions(transactions);
        Map<String, AdminTransactionDto> byRef = new HashMap<>();
        for (AdminTransactionDto dto : dtos) {
            byRef.put(dto.referenceNumber(), dto);
        }
        return byRef;
    }

    private Transaction persistReversalTransaction(Transaction tx, String originalRef) {
        try {
            return transactionRepository.saveAndFlush(tx);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException(
                    "Transaction '" + originalRef + "' has already been reversed.",
                    "Already undone once — no double refunds allowed."
            );
        }
    }

    private List<AdminTransactionDto> mapTransactions(List<Transaction> transactions) {
        if (transactions.isEmpty()) {
            return List.of();
        }
        List<Long> txIds = transactions.stream()
                .map(Transaction::getId)
                .filter(Objects::nonNull)
                .toList();

        Map<Long, String> reversalRefByOriginalId = new HashMap<>();
        if (!txIds.isEmpty()) {
            for (Transaction reversal : transactionRepository.findByReversedTransactionIdIn(txIds)) {
                if (reversal.getReversedTransactionId() != null) {
                    reversalRefByOriginalId.put(reversal.getReversedTransactionId(), reversal.getReferenceNumber());
                }
            }
        }

        Set<Long> reversedTargetIds = transactions.stream()
                .map(Transaction::getReversedTransactionId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, String> originalRefById = new HashMap<>();
        if (!reversedTargetIds.isEmpty()) {
            for (Transaction original : transactionRepository.findByIdIn(reversedTargetIds)) {
                originalRefById.put(original.getId(), original.getReferenceNumber());
            }
        }

        return transactions.stream()
                .map(tx -> {
                    String reversalRef = reversalRefByOriginalId.get(tx.getId());
                    String reversedRef = tx.getReversedTransactionId() != null
                            ? originalRefById.get(tx.getReversedTransactionId())
                            : null;
                    return toAdminTransaction(tx, reversalRef != null, reversalRef, reversedRef);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public AdminReportResponse getReports(String rawPeriod) {
        String normalizedPeriod = parsePeriod(rawPeriod);
        ZoneId zone = clock.getZone();

        boolean isDaily = "daily".equals(normalizedPeriod);
        DateTimeFormatter formatter = isDaily ? DAILY_FORMAT : MONTHLY_FORMAT;
        Map<String, MutableBucket> bucketMap = new LinkedHashMap<>();

        Instant startInclusive;
        Instant endExclusive;
        if (isDaily) {
            LocalDate today = LocalDate.now(clock);
            LocalDate startDate = today.minusDays(DAILY_REPORT_DAYS - 1L);
            for (int i = 0; i < DAILY_REPORT_DAYS; i++) {
                String label = startDate.plusDays(i).format(formatter);
                bucketMap.put(label, new MutableBucket(label));
            }
            startInclusive = startDate.atStartOfDay(zone).toInstant();
            endExclusive = today.plusDays(1).atStartOfDay(zone).toInstant();
        } else {
            YearMonth currentMonth = YearMonth.now(clock);
            YearMonth startMonth = currentMonth.minusMonths(MONTHLY_REPORT_MONTHS - 1L);
            for (int i = 0; i < MONTHLY_REPORT_MONTHS; i++) {
                String label = startMonth.plusMonths(i).format(formatter);
                bucketMap.put(label, new MutableBucket(label));
            }
            startInclusive = startMonth.atDay(1).atStartOfDay(zone).toInstant();
            endExclusive = currentMonth.plusMonths(1).atDay(1).atStartOfDay(zone).toInstant();
        }

        List<TransactionRepository.ReportRow> rows = transactionRepository.findReportRows(
                TransactionStatus.COMPLETED, startInclusive, endExclusive
        );
        for (TransactionRepository.ReportRow row : rows) {
            String label = row.getCreatedAt().atZone(zone).format(formatter);
            MutableBucket bucket = bucketMap.get(label);
            if (bucket != null) {
                bucket.add(row.getType(), normalizeMoney(row.getAmount()));
            }
        }

        List<ReportBucketDto> buckets = bucketMap.values().stream()
                .map(MutableBucket::toDto)
                .toList();
        return new AdminReportResponse(normalizedPeriod, zone.getId(), buckets);
    }

    private static AdminUserSummaryDto toUserSummary(User user, BankAccount account) {
        return new AdminUserSummaryDto(
                user.getId(),
                user.getUsername(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName(),
                account != null ? account.getAccountNumber() : null,
                account != null ? normalizeMoney(account.getBalance()) : null,
                user.getStatus(),
                user.getCreatedAt()
        );
    }

    private static AdminTransactionDto toAdminTransaction(
            Transaction tx,
            boolean reversed,
            String reversalReferenceNumber,
            String reversedReferenceNumber
    ) {
        BankAccount source = tx.getSourceAccount();
        BankAccount destination = tx.getDestinationAccount();
        return new AdminTransactionDto(
                tx.getReferenceNumber(),
                tx.getType(),
                source != null ? source.getAccountNumber() : null,
                source != null ? source.getUser().getFullName() : null,
                destination.getAccountNumber(),
                destination.getUser().getFullName(),
                normalizeMoney(tx.getAmount()),
                tx.getStatus(),
                tx.getNote(),
                tx.getCreatedAt(),
                reversed,
                reversalReferenceNumber,
                tx.getReversedTransactionId(),
                reversedReferenceNumber
        );
    }

    private static String normalizeOptional(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private static AccountStatus parseStatusFilter(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid status filter. Allowed values: ALL, ACTIVE, DISABLED.",
                    "Pick a real user status — ALL, ACTIVE, or DISABLED."
            );
        }
        return switch (rawStatus.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> null;
            case "ACTIVE" -> AccountStatus.ACTIVE;
            case "DISABLED" -> AccountStatus.DISABLED;
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid status filter '" + rawStatus + "'. Allowed values: ALL, ACTIVE, DISABLED.",
                    "Pick a real user status — ALL, ACTIVE, or DISABLED."
            );
        };
    }

    private static TransactionType parseTypeFilter(String rawType) {
        if (rawType == null || rawType.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid transaction type filter. Allowed values: ALL, CASH_IN, TRANSFER, REVERSAL.",
                    "Pick a real transaction type — ALL, CASH_IN, TRANSFER, or REVERSAL."
            );
        }
        return switch (rawType.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> null;
            case "CASH_IN" -> TransactionType.CASH_IN;
            case "TRANSFER" -> TransactionType.TRANSFER;
            case "REVERSAL" -> TransactionType.REVERSAL;
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid transaction type filter '" + rawType + "'. Allowed values: ALL, CASH_IN, TRANSFER, REVERSAL.",
                    "Pick a real transaction type — ALL, CASH_IN, TRANSFER, or REVERSAL."
            );
        };
    }

    private static String parsePeriod(String rawPeriod) {
        if (rawPeriod == null || rawPeriod.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report period. Allowed values: daily, monthly.",
                    "Choose daily or monthly — we don't do astrology charts yet."
            );
        }
        return switch (rawPeriod.trim().toLowerCase(Locale.ROOT)) {
            case "daily" -> "daily";
            case "monthly" -> "monthly";
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid report period '" + rawPeriod + "'. Allowed values: daily, monthly.",
                    "Choose daily or monthly — we don't do astrology charts yet."
            );
        };
    }

    private static int clampPageSize(int size) {
        return Math.min(MAX_PAGE_SIZE, Math.max(1, size));
    }

    private static String toLikePattern(String trimmedSearch) {
        String escaped = trimmedSearch.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    private static BigDecimal normalizeMoney(BigDecimal value) {
        if (value == null) {
            return ZERO_PHP;
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private static final class MutableBucket {
        private final String label;
        private long transactionCount;
        private BigDecimal cashInVolume = ZERO_PHP;
        private BigDecimal transferVolume = ZERO_PHP;

        private MutableBucket(String label) {
            this.label = label;
        }

        private void add(TransactionType type, BigDecimal amount) {
            this.transactionCount++;
            if (type == TransactionType.CASH_IN) {
                this.cashInVolume = this.cashInVolume.add(amount).setScale(2, RoundingMode.HALF_UP);
            } else if (type == TransactionType.TRANSFER) {
                this.transferVolume = this.transferVolume.add(amount).setScale(2, RoundingMode.HALF_UP);
            }
        }

        private ReportBucketDto toDto() {
            return new ReportBucketDto(label, transactionCount, cashInVolume, transferVolume);
        }
    }
}
