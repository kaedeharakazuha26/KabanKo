package com.kabanko.service;

import com.kabanko.repository.BankAccountRepository;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;

@Component
public class AccountNumberGenerator {

    private static final int MAX_ATTEMPTS = 100;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final BankAccountRepository bankAccountRepository;

    public AccountNumberGenerator(BankAccountRepository bankAccountRepository) {
        this.bankAccountRepository = bankAccountRepository;
    }

    public String generateUnique() {
        for (int attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
            int part1 = SECURE_RANDOM.nextInt(10_000);
            int part2 = SECURE_RANDOM.nextInt(10_000);
            String candidate = String.format("KBK-%04d-%04d", part1, part2);
            if (!bankAccountRepository.existsByAccountNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate a unique KabanKo account number after " + MAX_ATTEMPTS + " attempts.");
    }
}
