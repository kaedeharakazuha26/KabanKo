package com.kabanko.service;

import com.kabanko.domain.dto.CashInRequest;
import com.kabanko.domain.dto.TransactionReceipt;
import com.kabanko.domain.dto.TransferRequest;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.Transaction;
import com.kabanko.domain.entity.TransactionEntry;
import com.kabanko.domain.enums.EntryType;
import com.kabanko.domain.enums.TransactionStatus;
import com.kabanko.domain.enums.TransactionType;
import com.kabanko.dto.banking.DashboardResponse;
import com.kabanko.dto.banking.PagedResponse;
import com.kabanko.dto.banking.RecentContactDto;
import com.kabanko.dto.banking.RecipientLookupResponse;
import com.kabanko.dto.banking.TransactionHistoryItemDto;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.exception.KaBankoException;
import com.kabanko.exception.ResourceNotFoundException;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.TransactionEntryRepository;
import com.kabanko.repository.TransactionRepository;
import com.kabanko.util.PhilippineMobileNumber;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
public class CustomerBankingService {

    public static final String CASH_IN_COUNTERPARTY_NAME = "Self (Cash In)";
    public static final String CASH_IN_WITTY_MESSAGE = "Money has entered the building!";
    public static final String TRANSFER_WITTY_MESSAGE = "Money successfully escaped your account.";
    public static final String SELF_TRANSFER_MESSAGE = "You cannot transfer funds to your own account.";
    public static final String RECIPIENT_DISABLED_MESSAGE = "Recipient account is currently disabled.";

    private static final int RECENT_TRANSACTIONS_LIMIT = 5;
    private static final int RECENT_CONTACTS_LIMIT = 8;
    private static final int RECENT_CONTACTS_SCAN_LIMIT = 100;
    private static final int MAX_PAGE_SIZE = 100;
    private static final BigDecimal ZERO_PHP = new BigDecimal("0.00");

    private final BankAccountRepository bankAccountRepository;
    private final TransactionRepository transactionRepository;
    private final TransactionEntryRepository transactionEntryRepository;
    private final ReferenceNumberGenerator referenceNumberGenerator;
    private final Clock clock;

    public CustomerBankingService(
            BankAccountRepository bankAccountRepository,
            TransactionRepository transactionRepository,
            TransactionEntryRepository transactionEntryRepository,
            ReferenceNumberGenerator referenceNumberGenerator,
            Clock clock
    ) {
        this.bankAccountRepository = bankAccountRepository;
        this.transactionRepository = transactionRepository;
        this.transactionEntryRepository = transactionEntryRepository;
        this.referenceNumberGenerator = referenceNumberGenerator;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboard(Long userId) {
        BankAccount account = bankAccountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        BigDecimal totalCashIn = normalizeMoney(transactionEntryRepository.sumAmountByAccountAndTypeAndEntryType(
                account.getId(), TransactionStatus.COMPLETED, TransactionType.CASH_IN, EntryType.CREDIT
        ));
        BigDecimal totalTransferredOut = normalizeMoney(transactionEntryRepository.sumAmountByAccountAndTypeAndEntryType(
                account.getId(), TransactionStatus.COMPLETED, TransactionType.TRANSFER, EntryType.DEBIT
        ));
        BigDecimal totalReceivedIn = normalizeMoney(transactionEntryRepository.sumAmountByAccountAndTypeAndEntryType(
                account.getId(), TransactionStatus.COMPLETED, TransactionType.TRANSFER, EntryType.CREDIT
        ));

        List<TransactionHistoryItemDto> recentTransactions = transactionEntryRepository
                .findCompletedHistoryByAccountId(
                        account.getId(),
                        TransactionStatus.COMPLETED,
                        PageRequest.of(0, RECENT_TRANSACTIONS_LIMIT)
                )
                .getContent()
                .stream()
                .map(CustomerBankingService::toHistoryItem)
                .toList();

        return new DashboardResponse(
                account.getAccountNumber(),
                normalizeMoney(account.getBalance()),
                account.getStatus(),
                totalCashIn,
                totalTransferredOut,
                totalReceivedIn,
                recentTransactions
        );
    }

    @Transactional
    public TransactionReceipt cashIn(Long userId, CashInRequest request) {
        // Resolve the ID without loading BankAccount into the L1 cache before locking.
        Long accountId = bankAccountRepository.findIdByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        BankAccount account = bankAccountRepository.findByIdForUpdate(accountId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        if (!account.getUser().isActive()) {
            throw new AccountDisabledException("Your account is disabled.");
        }

        account.deposit(request.getAmount());
        BigDecimal normalizedAmount = normalizeMoney(request.getAmount());
        String cleanNote = normalizeNote(request.getNote());
        String referenceNumber = referenceNumberGenerator.generateUnique();
        Instant now = clock.instant();

        Transaction transaction = transactionRepository.save(new Transaction(
                referenceNumber,
                TransactionType.CASH_IN,
                null,
                account,
                normalizedAmount,
                TransactionStatus.COMPLETED,
                cleanNote,
                now
        ));

        transactionEntryRepository.save(new TransactionEntry(
                transaction,
                account,
                EntryType.CREDIT,
                normalizedAmount,
                normalizeMoney(account.getBalance()),
                now
        ));

        return new TransactionReceipt(
                referenceNumber,
                TransactionType.CASH_IN,
                normalizedAmount,
                normalizeMoney(account.getBalance()),
                null,
                CASH_IN_COUNTERPARTY_NAME,
                cleanNote,
                TransactionStatus.COMPLETED,
                now,
                CASH_IN_WITTY_MESSAGE
        );
    }

    @Transactional(readOnly = true)
    public List<RecentContactDto> getRecentContacts(Long userId) {
        BankAccount ownAccount = bankAccountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        List<TransactionEntry> entries = transactionEntryRepository.findCompletedTransferEntriesByAccountId(
                ownAccount.getId(),
                TransactionStatus.COMPLETED,
                TransactionType.TRANSFER,
                PageRequest.of(0, RECENT_CONTACTS_SCAN_LIMIT)
        );

        Map<Long, RecentContactDto> byAccountId = new LinkedHashMap<>();
        for (TransactionEntry entry : entries) {
            Transaction tx = entry.getTransaction();
            BankAccount counterparty = entry.getEntryType() == EntryType.DEBIT
                    ? tx.getDestinationAccount()
                    : tx.getSourceAccount();
            if (counterparty == null || counterparty.getId().equals(ownAccount.getId())) {
                continue;
            }
            if (!counterparty.isActive() || !counterparty.getUser().isActive()) {
                continue;
            }

            Long cid = counterparty.getId();
            RecentContactDto existing = byAccountId.get(cid);
            if (existing == null) {
                if (byAccountId.size() >= RECENT_CONTACTS_LIMIT) {
                    continue;
                }
                String avatarId = counterparty.getUser().getAvatarId();
                byAccountId.put(cid, new RecentContactDto(
                        counterparty.getAccountNumber(),
                        counterparty.getUser().getFirstName(),
                        counterparty.getUser().getFullName(),
                        avatarId != null ? avatarId : "sprout",
                        entry.getCreatedAt(),
                        1L
                ));
            } else {
                byAccountId.put(cid, new RecentContactDto(
                        existing.accountNumber(),
                        existing.firstName(),
                        existing.fullName(),
                        existing.avatarId(),
                        existing.lastTransactionAt(),
                        existing.transactionCount() + 1L
                ));
            }
        }
        return List.copyOf(byAccountId.values());
    }

    @Transactional(readOnly = true)
    public RecipientLookupResponse lookupRecipient(Long userId, String rawAccountNumber) {
        String normalizedAccountNumber = normalizeAccountNumber(rawAccountNumber);
        BankAccount senderAccount = bankAccountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        if (!senderAccount.isActive() || !senderAccount.getUser().isActive()) {
            throw new AccountDisabledException("Your account is disabled.");
        }

        if (senderAccount.getAccountNumber().equalsIgnoreCase(normalizedAccountNumber)) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    SELF_TRANSFER_MESSAGE,
                    "Sending money to yourself? That's just a cash-in with extra steps."
            );
        }

        BankAccount recipientAccount = bankAccountRepository.findByAccountNumber(normalizedAccountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Recipient account not found."));

        if (!recipientAccount.isActive() || !recipientAccount.getUser().isActive()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    RECIPIENT_DISABLED_MESSAGE,
                    "That kaban is currently on timeout and cannot receive transfers."
            );
        }

        return new RecipientLookupResponse(
                recipientAccount.getAccountNumber(),
                recipientAccount.getUser().getFullName()
        );
    }

    @Transactional
    public TransactionReceipt transfer(Long userId, TransferRequest request) {
        String recipientAccountNumber = normalizeAccountNumber(request.getRecipientAccountNumber());

        // Resolve IDs only so neither BankAccount sits stale in the persistence context before FOR UPDATE.
        Long senderId = bankAccountRepository.findIdByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));
        Long recipientId = bankAccountRepository.findIdByAccountNumber(recipientAccountNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Recipient account not found."));

        if (senderId.equals(recipientId)) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    SELF_TRANSFER_MESSAGE,
                    "Sending money to yourself? That's just a cash-in with extra steps."
            );
        }

        // Always lock in ascending account ID order to eliminate opposite-direction deadlocks.
        Long firstId = senderId < recipientId ? senderId : recipientId;
        Long secondId = senderId < recipientId ? recipientId : senderId;

        BankAccount firstLocked = bankAccountRepository.findByIdForUpdate(firstId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));
        BankAccount secondLocked = bankAccountRepository.findByIdForUpdate(secondId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        BankAccount sender = firstId.equals(senderId) ? firstLocked : secondLocked;
        BankAccount recipient = firstId.equals(recipientId) ? firstLocked : secondLocked;

        if (!sender.isActive() || !sender.getUser().isActive()) {
            throw new AccountDisabledException("Your account is disabled.");
        }
        if (!recipient.isActive() || !recipient.getUser().isActive()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    RECIPIENT_DISABLED_MESSAGE,
                    "That kaban is currently on timeout and cannot receive transfers."
            );
        }

        sender.withdraw(request.getAmount());
        recipient.deposit(request.getAmount());

        BigDecimal normalizedAmount = normalizeMoney(request.getAmount());
        BigDecimal senderBalanceAfter = normalizeMoney(sender.getBalance());
        BigDecimal recipientBalanceAfter = normalizeMoney(recipient.getBalance());
        String cleanNote = normalizeNote(request.getNote());
        String referenceNumber = referenceNumberGenerator.generateUnique();
        Instant now = clock.instant();

        Transaction transaction = transactionRepository.save(new Transaction(
                referenceNumber,
                TransactionType.TRANSFER,
                sender,
                recipient,
                normalizedAmount,
                TransactionStatus.COMPLETED,
                cleanNote,
                now
        ));

        transactionEntryRepository.save(new TransactionEntry(
                transaction,
                sender,
                EntryType.DEBIT,
                normalizedAmount,
                senderBalanceAfter,
                now
        ));
        transactionEntryRepository.save(new TransactionEntry(
                transaction,
                recipient,
                EntryType.CREDIT,
                normalizedAmount,
                recipientBalanceAfter,
                now
        ));

        return new TransactionReceipt(
                referenceNumber,
                TransactionType.TRANSFER,
                normalizedAmount,
                senderBalanceAfter,
                recipient.getAccountNumber(),
                recipient.getUser().getFullName(),
                cleanNote,
                TransactionStatus.COMPLETED,
                now,
                TRANSFER_WITTY_MESSAGE
        );
    }

    @Transactional(readOnly = true)
    public PagedResponse<TransactionHistoryItemDto> getTransactionHistory(
            Long userId,
            String rawFilter,
            int page,
            int size
    ) {
        if (rawFilter == null || rawFilter.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid filter value. Allowed values: ALL, CASH_IN, INCOMING, OUTGOING.",
                    "Pick a real filter — ALL, CASH_IN, INCOMING, or OUTGOING."
            );
        }

        String normalizedFilter = rawFilter.trim().toUpperCase(Locale.ROOT);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        Pageable pageable = PageRequest.of(safePage, safeSize);

        BankAccount account = bankAccountRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found."));

        Page<TransactionEntry> entryPage = switch (normalizedFilter) {
            case "ALL" -> transactionEntryRepository.findCompletedHistoryByAccountId(
                    account.getId(), TransactionStatus.COMPLETED, pageable
            );
            case "CASH_IN" -> transactionEntryRepository.findCompletedHistoryByAccountIdAndTypeAndEntryType(
                    account.getId(), TransactionStatus.COMPLETED, TransactionType.CASH_IN, EntryType.CREDIT, pageable
            );
            case "INCOMING" -> transactionEntryRepository.findCompletedHistoryByAccountIdAndTypeAndEntryType(
                    account.getId(), TransactionStatus.COMPLETED, TransactionType.TRANSFER, EntryType.CREDIT, pageable
            );
            case "OUTGOING" -> transactionEntryRepository.findCompletedHistoryByAccountIdAndTypeAndEntryType(
                    account.getId(), TransactionStatus.COMPLETED, TransactionType.TRANSFER, EntryType.DEBIT, pageable
            );
            default -> throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid filter '" + rawFilter + "'. Allowed values: ALL, CASH_IN, INCOMING, OUTGOING.",
                    "Pick a real filter — ALL, CASH_IN, INCOMING, or OUTGOING."
            );
        };

        List<TransactionHistoryItemDto> items = entryPage.getContent().stream()
                .map(CustomerBankingService::toHistoryItem)
                .toList();
        return PagedResponse.from(entryPage, items);
    }

    public static TransactionHistoryItemDto toHistoryItem(TransactionEntry entry) {
        Transaction tx = entry.getTransaction();
        String direction;
        String counterpartyAccountNumber;
        String counterpartyName;

        if (tx.getType() == TransactionType.CASH_IN) {
            direction = "CASH_IN";
            counterpartyAccountNumber = null;
            counterpartyName = CASH_IN_COUNTERPARTY_NAME;
        } else if (tx.getType() == TransactionType.REVERSAL) {
            direction = "REVERSAL";
            BankAccount source = tx.getSourceAccount();
            BankAccount destination = tx.getDestinationAccount();
            if (source != null && source.getId().equals(destination.getId())) {
                counterpartyAccountNumber = null;
                counterpartyName = "KabanKo Reversal (Cash In)";
            } else if (entry.getEntryType() == EntryType.DEBIT) {
                counterpartyAccountNumber = destination.getAccountNumber();
                counterpartyName = destination.getUser().getFullName();
            } else {
                counterpartyAccountNumber = source != null ? source.getAccountNumber() : null;
                counterpartyName = source != null ? source.getUser().getFullName() : "KabanKo Reversal";
            }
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

    private static String normalizeAccountNumber(String rawAccountNumber) {
        if (rawAccountNumber == null || rawAccountNumber.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Recipient mobile number is required.",
                    "Give us a PH mobile number before asking the vault to move money."
            );
        }
        return PhilippineMobileNumber.normalize(rawAccountNumber);
    }

    private static String normalizeNote(String rawNote) {
        if (rawNote == null) {
            return null;
        }
        String trimmed = rawNote.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static BigDecimal normalizeMoney(BigDecimal value) {
        if (value == null) {
            return ZERO_PHP;
        }
        return value.setScale(2, RoundingMode.HALF_UP);
    }
}
