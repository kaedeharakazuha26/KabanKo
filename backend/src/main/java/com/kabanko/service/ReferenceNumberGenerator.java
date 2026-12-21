package com.kabanko.service;

import com.kabanko.repository.TransactionRepository;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Component
public class ReferenceNumberGenerator {

    private static final int MAX_ATTEMPTS = 100;
    private static final int SUFFIX_LENGTH = 6;
    private static final char[] ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".toCharArray();
    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.BASIC_ISO_DATE;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final TransactionRepository transactionRepository;
    private final Clock clock;

    public ReferenceNumberGenerator(TransactionRepository transactionRepository, Clock clock) {
        this.transactionRepository = transactionRepository;
        this.clock = clock;
    }

    public String generateUnique() {
        String datePart = LocalDate.now(clock).format(DATE_FORMATTER);
        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            String candidate = "TXN-" + datePart + "-" + randomSuffix();
            if (!transactionRepository.existsByReferenceNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException(
                "Unable to generate a unique transaction reference number after " + MAX_ATTEMPTS + " attempts."
        );
    }

    private static String randomSuffix() {
        StringBuilder sb = new StringBuilder(SUFFIX_LENGTH);
        for (int i = 0; i < SUFFIX_LENGTH; i++) {
            sb.append(ALPHABET[SECURE_RANDOM.nextInt(ALPHABET.length)]);
        }
        return sb.toString();
    }
}
