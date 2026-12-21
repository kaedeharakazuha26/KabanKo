package com.kabanko.security;

import com.kabanko.domain.enums.UserRole;
import com.kabanko.repository.UserRepository;
import com.kabanko.service.AdminBootstrapRunner;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.security.crypto.password.PasswordEncoder;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

class JwtServiceTest {

    private static final String SECRET = "kabanko-unit-test-jwt-secret-key-at-least-48-bytes-long";
    private SecretKey signingKey;
    private JwtService jwtService;

    @BeforeEach
    void setUp() {
        signingKey = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        JwtProperties properties = new JwtProperties();
        properties.setSecret(SECRET);
        properties.setExpirationHours(24);
        jwtService = new JwtService(properties);
    }

    @Test
    void constructor_rejectsBlankShortSecretAndNonPositiveExpiration() {
        JwtProperties blank = new JwtProperties();
        blank.setSecret("   ");
        blank.setExpirationHours(24);
        assertThatThrownBy(() -> new JwtService(blank))
                .isInstanceOf(IllegalStateException.class);

        JwtProperties shortSecret = new JwtProperties();
        shortSecret.setSecret("too-short-secret-under-32-bytes");
        shortSecret.setExpirationHours(24);
        assertThatThrownBy(() -> new JwtService(shortSecret))
                .isInstanceOf(IllegalStateException.class);

        JwtProperties zeroExp = new JwtProperties();
        zeroExp.setSecret(SECRET);
        zeroExp.setExpirationHours(0);
        assertThatThrownBy(() -> new JwtService(zeroExp))
                .isInstanceOf(IllegalStateException.class);

        JwtProperties negativeExp = new JwtProperties();
        negativeExp.setSecret(SECRET);
        negativeExp.setExpirationHours(-5);
        assertThatThrownBy(() -> new JwtService(negativeExp))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void parseAndValidate_rejectsMalformedWrongSignatureExpiredAndWrongAlgorithm() {
        Instant now = Instant.now();

        assertThatThrownBy(() -> jwtService.parseAndValidate("not-a-jwt"))
                .isInstanceOf(JwtException.class);

        SecretKey otherKey = Keys.hmacShaKeyFor(
                "another-completely-different-secret-key-at-least-32-bytes".getBytes(StandardCharsets.UTF_8)
        );
        String wrongSig = Jwts.builder()
                .subject("juan")
                .claim("uid", 1L)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", 0)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(3600)))
                .signWith(otherKey, Jwts.SIG.HS256)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidate(wrongSig))
                .isInstanceOf(JwtException.class);

        String expired = Jwts.builder()
                .subject("juan")
                .claim("uid", 1L)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", 0)
                .issuedAt(Date.from(now.minusSeconds(7200)))
                .expiration(Date.from(now.minusSeconds(60)))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidate(expired))
                .isInstanceOf(JwtException.class);

        String wrongAlg = Jwts.builder()
                .subject("juan")
                .claim("uid", 1L)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", 0)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(3600)))
                .signWith(signingKey, Jwts.SIG.HS384)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidate(wrongAlg))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void parseAndValidate_rejectsMissingIatExpAndInvalidUidOrVerClaims() {
        Instant now = Instant.now();

        String missingExp = Jwts.builder()
                .subject("juan")
                .claim("uid", 1L)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", 0)
                .issuedAt(Date.from(now))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidate(missingExp))
                .isInstanceOf(JwtException.class);

        String missingIat = Jwts.builder()
                .subject("juan")
                .claim("uid", 1L)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", 0)
                .expiration(Date.from(now.plusSeconds(3600)))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
        assertThatThrownBy(() -> jwtService.parseAndValidate(missingIat))
                .isInstanceOf(JwtException.class);

        for (Object invalidUid : new Object[]{0, -1, 1.5, "1"}) {
            String token = buildToken(invalidUid, 0, now);
            assertThatThrownBy(() -> jwtService.parseAndValidate(token))
                    .as("Expected invalid uid %s to be rejected", invalidUid)
                    .isInstanceOf(JwtException.class);
        }

        for (Object invalidVer : new Object[]{-1, 0.5, "0", 1.0}) {
            String token = buildToken(1L, invalidVer, now);
            assertThatThrownBy(() -> jwtService.parseAndValidate(token))
                    .as("Expected invalid ver %s to be rejected", invalidVer)
                    .isInstanceOf(JwtException.class);
        }

        JwtService.JwtClaims valid = jwtService.parseAndValidate(buildToken(42L, 3, now));
        assertThat(valid.userId()).isEqualTo(42L);
        assertThat(valid.username()).isEqualTo("juan");
        assertThat(valid.role()).isEqualTo(UserRole.CUSTOMER);
        assertThat(valid.tokenVersion()).isEqualTo(3);
    }

    @Test
    void adminBootstrapRunner_failsFastOnBlankProperties() {
        UserRepository userRepository = mock(UserRepository.class);
        PasswordEncoder passwordEncoder = mock(PasswordEncoder.class);
        DefaultApplicationArguments args = new DefaultApplicationArguments();

        assertThatThrownBy(() -> new AdminBootstrapRunner(userRepository, passwordEncoder, " ", "Pass@1234", "KabanKo", "Admin").run(args))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_USERNAME");
        assertThatThrownBy(() -> new AdminBootstrapRunner(userRepository, passwordEncoder, "admin", "", "KabanKo", "Admin").run(args))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_PASSWORD");
        assertThatThrownBy(() -> new AdminBootstrapRunner(userRepository, passwordEncoder, "admin", "Pass@1234", "   ", "Admin").run(args))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_FIRST_NAME");
        assertThatThrownBy(() -> new AdminBootstrapRunner(userRepository, passwordEncoder, "admin", "Pass@1234", "KabanKo", null).run(args))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("ADMIN_LAST_NAME");

        verifyNoInteractions(userRepository, passwordEncoder);
    }

    private String buildToken(Object uid, Object ver, Instant now) {
        return Jwts.builder()
                .subject("juan")
                .claim("uid", uid)
                .claim("role", UserRole.CUSTOMER.name())
                .claim("ver", ver)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(3600)))
                .signWith(signingKey, Jwts.SIG.HS256)
                .compact();
    }
}
