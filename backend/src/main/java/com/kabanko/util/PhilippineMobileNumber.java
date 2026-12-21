package com.kabanko.util;

import com.kabanko.exception.KaBankoException;
import org.springframework.http.HttpStatus;

import java.util.regex.Pattern;

/**
 * Validates and normalizes Philippine mobile numbers into canonical 11-digit {@code 09XXXXXXXXX}
 * format used as KabanKo customer account numbers.
 */
public final class PhilippineMobileNumber {

    public static final String INVALID_MESSAGE =
            "Enter a valid Philippine mobile number (e.g. 09171234567 or +639171234567).";
    public static final String INVALID_WITTY_MESSAGE =
            "That doesn't look like a Philippine mobile number.";
    public static final Pattern CANONICAL_PATTERN = Pattern.compile("^09\\d{9}$");

    private PhilippineMobileNumber() {
    }

    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Mobile number is required.",
                    "Give us a PH mobile number before opening the vault."
            );
        }

        // Strip common formatting characters (spaces, hyphens, parentheses, dots).
        String compact = raw.trim().replaceAll("[\\s\\-().]+", "");
        String candidate;
        if (compact.startsWith("+63")) {
            candidate = "0" + compact.substring(3);
        } else if (compact.startsWith("63") && compact.length() == 12) {
            candidate = "0" + compact.substring(2);
        } else if (compact.startsWith("9") && compact.length() == 10) {
            candidate = "0" + compact;
        } else {
            candidate = compact;
        }

        if (!CANONICAL_PATTERN.matcher(candidate).matches()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    INVALID_MESSAGE,
                    INVALID_WITTY_MESSAGE
            );
        }
        return candidate;
    }

    public static boolean isValid(String raw) {
        try {
            normalize(raw);
            return true;
        } catch (KaBankoException ex) {
            return false;
        }
    }
}
