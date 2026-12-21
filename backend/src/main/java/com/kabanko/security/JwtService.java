package com.kabanko.security;

import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private static final int MIN_SECRET_BYTES = 32;
    private static final String CLAIM_USER_ID = "uid";
    private static final String CLAIM_ROLE = "role";
    private static final String CLAIM_TOKEN_VERSION = "ver";

    private final SecretKey signingKey;
    private final Duration expiration;

    public JwtService(JwtProperties properties) {
        if (properties.getSecret() == null || properties.getSecret().isBlank()) {
            throw new IllegalStateException("kabanko.jwt.secret must be configured and non-blank.");
        }
        byte[] keyBytes = properties.getSecret().getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < MIN_SECRET_BYTES) {
            throw new IllegalStateException("kabanko.jwt.secret must be at least 32 bytes for HS256.");
        }
        if (properties.getExpirationHours() <= 0) {
            throw new IllegalStateException("kabanko.jwt.expiration-hours must be positive.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        this.expiration = Duration.ofHours(properties.getExpirationHours());
    }

    public String generateToken(User user) {
        Instant now = Instant.now();
        Instant expiresAt = now.plus(expiration);

        return Jwts.builder()
                .subject(user.getUsername())
                .claim(CLAIM_USER_ID, user.getId())
                .claim(CLAIM_ROLE, user.getRole().name())
                .claim(CLAIM_TOKEN_VERSION, user.getTokenVersion())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }

    public JwtClaims parseAndValidate(String token) {
        Jws<Claims> jws = Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token);

        if (!Jwts.SIG.HS256.getId().equals(jws.getHeader().getAlgorithm())) {
            throw new MalformedJwtException("Unexpected JWT signing algorithm.");
        }

        Claims claims = jws.getPayload();
        if (claims.getIssuedAt() == null || claims.getExpiration() == null) {
            throw new MalformedJwtException("JWT must include iat and exp claims.");
        }

        String username = claims.getSubject();
        String roleValue = claims.get(CLAIM_ROLE, String.class);

        if (username == null || username.isBlank() || roleValue == null || roleValue.isBlank()) {
            throw new MalformedJwtException("Required JWT claims are missing.");
        }

        long userId = extractPositiveLong(claims, CLAIM_USER_ID);
        int tokenVersion = extractNonNegativeInt(claims, CLAIM_TOKEN_VERSION);

        UserRole role;
        try {
            role = UserRole.valueOf(roleValue);
        } catch (IllegalArgumentException ex) {
            throw new MalformedJwtException("Invalid role claim in JWT.");
        }

        return new JwtClaims(userId, username, role, tokenVersion);
    }

    private static long extractPositiveLong(Claims claims, String claimName) {
        long value = extractIntegralLong(claims, claimName);
        if (value <= 0) {
            throw new MalformedJwtException("JWT claim '" + claimName + "' must be positive.");
        }
        return value;
    }

    private static int extractNonNegativeInt(Claims claims, String claimName) {
        long value = extractIntegralLong(claims, claimName);
        if (value < 0 || value > Integer.MAX_VALUE) {
            throw new MalformedJwtException("JWT claim '" + claimName + "' must be a non-negative integer.");
        }
        return (int) value;
    }

    private static long extractIntegralLong(Claims claims, String claimName) {
        Object raw = claims.get(claimName);
        if (raw == null) {
            throw new MalformedJwtException("Required JWT claim '" + claimName + "' is missing.");
        }
        if (raw instanceof Byte || raw instanceof Short || raw instanceof Integer || raw instanceof Long) {
            return ((Number) raw).longValue();
        }
        if (raw instanceof BigInteger bigInteger) {
            try {
                return bigInteger.longValueExact();
            } catch (ArithmeticException ex) {
                throw new MalformedJwtException("JWT claim '" + claimName + "' is out of range.");
            }
        }
        throw new MalformedJwtException("JWT claim '" + claimName + "' must be an integer.");
    }

    public record JwtClaims(Long userId, String username, UserRole role, int tokenVersion) {
    }
}
