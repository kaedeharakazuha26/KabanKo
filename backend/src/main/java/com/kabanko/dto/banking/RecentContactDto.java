package com.kabanko.dto.banking;

import java.time.Instant;

public record RecentContactDto(
        String accountNumber,
        String firstName,
        String fullName,
        String avatarId,
        Instant lastTransactionAt,
        long transactionCount
) {
}
