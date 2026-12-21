package com.kabanko.service;

import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.AccountStatus;
import com.kabanko.domain.enums.EntryType;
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
import com.kabanko.dto.admin.UpdateUserStatusRequest;
import com.kabanko.dto.auth.SecurityLogDto;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.dto.banking.TransactionHistoryItemDto;
import com.kabanko.exception.KaBankoException;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.AccountSecurityLogRepository;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.repository.UserRepository;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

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
    private final SecurityLogService securityLogService;
    private final Clock clock;

    public AdminService(
            UserRepository userRepository,
            BankAccountRepository bankAccountRepository,
            TransactionRepository transactionRepository,
            TransactionEntryRepository transactionEntryRepository,
            AccountSecurityLogRepository securityLogRepository,
            SecurityLogService securityLogService,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.bankAccountRepository = bankAccountRepository;
        this.transactionRepository = transactionRepository;
        this.transactionEntryRepository = transactionEntryRepository;
        this.securityLogRepository = securityLogRepository;
        this.securityLogService = securityLogService;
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
                .map(AdminService::toHistoryItem)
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

        List<AdminTransactionDto> content = txPage.getContent().stream()
                .map(AdminService::toAdminTransaction)
                .toList();
        return PagedResponse.from(txPage, content);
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

    private static AdminTransactionDto toAdminTransaction(Transaction tx) {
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
                tx.getCreatedAt()
        );
    }

    private static TransactionHistoryItemDto toHistoryItem(TransactionEntry entry) {
        Transaction tx = entry.getTransaction();
        String direction;
        String counterpartyAccountNumber;
        String counterpartyName;

        if (tx.getType() == TransactionType.CASH_IN) {
            direction = "CASH_IN";
            counterpartyAccountNumber = null;
            counterpartyName = CustomerBankingService.CASH_IN_COUNTERPARTY_NAME;
        } else if (entry.getEntryType() == EntryType.DEBIT) {
            direction = "OUTGOING";
            BankAccount destination = tx.getDestinationAccount();
            counterpartyAccountNumber = destination.getAccountNumber();
            counterpartyName = destination.getUser().getFullName();
        } else {
            direction = "INCOMING";
            BankAccount source = tx.getSourceAccount();
            counterpartyAccountNumber = source != null ? source.getAccountNumber() : null;
            counterpartyName = source != null ? source.getUser().getFullName() : "Unknown";
        }

        return new TransactionHistoryItemDto(
                tx.getReferenceNumber(),
                tx.getType(),
                direction,
                normalizeMoney(entry.getAmount()),
                normalizeMoney(entry.getBalanceAfter()),
                counterpartyAccountNumber,
                counterpartyName,
                tx.getNote(),
                tx.getStatus(),
                entry.getCreatedAt()
        );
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
                    "Invalid transaction type filter. Allowed values: ALL, CASH_IN, TRANSFER.",
                    "Pick a real transaction type — ALL, CASH_IN, or TRANSFER."
            );
        }
        return switch (rawType.trim().toUpperCase(Locale.ROOT)) {
            case "ALL" -> null;
            case "CASH_IN" -> TransactionType.CASH_IN;
            case "TRANSFER" -> TransactionType.TRANSFER;
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid transaction type filter '" + rawType + "'. Allowed values: ALL, CASH_IN, TRANSFER.",
                    "Pick a real transaction type — ALL, CASH_IN, or TRANSFER."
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
