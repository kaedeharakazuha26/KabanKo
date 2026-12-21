package com.kabanko.dto.banking;

public record RecipientLookupResponse(
        String accountNumber,
        String recipientName
) {
}
