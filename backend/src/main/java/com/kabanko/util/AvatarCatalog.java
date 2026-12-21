package com.kabanko.util;

import com.kabanko.exception.KaBankoException;
import org.springframework.http.HttpStatus;

import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Curated catalog of KabanKo user profile avatar IDs (distinct from Barya the mascot).
 */
public final class AvatarCatalog {

    public static final String DEFAULT_AVATAR_ID = "sprout";

    public static final List<String> ALL_IDS = List.of(
            "sprout",
            "sunbeam",
            "ocean",
            "peach",
            "berry",
            "indigo",
            "coral",
            "honey",
            "mint",
            "sky",
            "plum",
            "citrus"
    );

    private static final Set<String> ALLOWED = Set.copyOf(ALL_IDS);
    private static final SecureRandom RANDOM = new SecureRandom();

    private AvatarCatalog() {
    }

    public static String randomAvatarId() {
        return ALL_IDS.get(RANDOM.nextInt(ALL_IDS.size()));
    }

    public static String validateOrThrow(String rawAvatarId) {
        if (rawAvatarId == null || rawAvatarId.isBlank()) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Please choose a profile avatar.",
                    "Even empty kaban owners need a good profile picture."
            );
        }
        String normalized = rawAvatarId.trim().toLowerCase(Locale.ROOT);
        if (!ALLOWED.contains(normalized)) {
            throw new KaBankoException(
                    HttpStatus.BAD_REQUEST,
                    "Selected avatar is not available.",
                    "Pick one of the official KabanKo avatars."
            );
        }
        return normalized;
    }
}
