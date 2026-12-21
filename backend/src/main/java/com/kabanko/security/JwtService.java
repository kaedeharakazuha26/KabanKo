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
        String username = claims.getSubject();
        Number userIdValue = claims.get(CLAIM_USER_ID, Number.class);
        String roleValue = claims.get(CLAIM_ROLE, String.class);
        Number versionValue = claims.get(CLAIM_TOKEN_VERSION, Number.class);

        if (username == null || username.isBlank()
                || userIdValue == null
                || roleValue == null || roleValue.isBlank()
                || versionValue == null) {
            throw new MalformedJwtException("Required JWT claims are missing.");
        }

        UserRole role;
        try {
            role = UserRole.valueOf(roleValue);
        } catch (IllegalArgumentException ex) {
            throw new MalformedJwtException("Invalid role claim in JWT.");
        }

        return new JwtClaims(userIdValue.longValue(), username, role, versionValue.intValue());
    }

    public record JwtClaims(Long userId, String username, UserRole role, int tokenVersion) {
    }
}
