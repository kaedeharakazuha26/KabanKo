package com.kabanko.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.entity.AccountSecurityLog;
import com.kabanko.domain.entity.BankAccount;
import com.kabanko.domain.entity.User;
import com.kabanko.domain.enums.SecurityEventType;
import com.kabanko.domain.enums.UserRole;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.repository.AccountSecurityLogRepository;
import com.kabanko.repository.BankAccountRepository;
import com.kabanko.repository.UserRepository;
import com.kabanko.util.AvatarCatalog;
import com.kabanko.util.PhilippineMobileNumber;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndSecurityIntegrationTest {

    private static final AtomicInteger MOBILE_SEQ = new AtomicInteger(100);

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BankAccountRepository bankAccountRepository;

    @Autowired
    private AccountSecurityLogRepository accountSecurityLogRepository;

    @Autowired
    private JwtProperties jwtProperties;

    @Test
    void register_createsCustomerAndZeroBalanceKbkAccount_andNeverLeaksPasswordHash() throws Exception {
        String rawPassword = "SecretPassword123!";
        String payload = """
                {
                  "firstName": "Juan",
                  "lastName": "Dela Cruz",
                  "email": "Juan.DC@example.com",
                  "mobileNumber": "09171000001",
                  "password": "%s",
                  "role": "ADMIN"
                }
                """.formatted(rawPassword);

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.wittyMessage").value("Congratulations! You're officially broke with us."))
                .andExpect(jsonPath("$.user.username").value("juan.dc@example.com"))
                .andExpect(jsonPath("$.user.firstName").value("Juan"))
                .andExpect(jsonPath("$.user.lastName").value("Dela Cruz"))
                .andExpect(jsonPath("$.user.fullName").value("Juan Dela Cruz"))
                .andExpect(jsonPath("$.user.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.user.status").value("ACTIVE"))
                .andExpect(jsonPath("$.user.accountNumber").value(matchesPattern("09\\d{9}")))
                .andExpect(jsonPath("$.user.balance").value(0.00))
                .andExpect(jsonPath("$.user.accountStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.user.avatarId").isNotEmpty())
                .andExpect(jsonPath("$.user.createdAt").isNotEmpty())
                .andReturn();

        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("passwordHash");
        assertThat(body).doesNotContain(rawPassword);

        JsonNode registerJson = objectMapper.readTree(body);
        String assignedAvatarId = registerJson.get("user").get("avatarId").asText();
        assertThat(assignedAvatarId).isIn(AvatarCatalog.ALL_IDS);

        User saved = userRepository.findByUsernameIgnoreCase("juan.dc@example.com").orElseThrow();
        assertThat(saved.getRole()).isEqualTo(UserRole.CUSTOMER);
        assertThat(saved.getAvatarId()).isEqualTo(assignedAvatarId);
        assertThat(saved.getPasswordHash()).isNotEqualTo(rawPassword);
        assertThat(saved.getPasswordHash()).startsWith("$2");

        BankAccount account = bankAccountRepository.findByUserId(saved.getId()).orElseThrow();
        assertThat(account.getAccountNumber()).matches("09\\d{9}");
        assertThat(account.getBalance()).isEqualByComparingTo("0.00");

        List<AccountSecurityLog> logs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> saved.getId().equals(log.getUser() != null ? log.getUser().getId() : null))
                .toList();
        assertThat(logs).extracting(AccountSecurityLog::getEventType)
                .contains(SecurityEventType.REGISTER);

        String token = registerJson.get("token").asText();
        MvcResult meResult = mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("juan.dc@example.com"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.accountNumber").value(account.getAccountNumber()))
                .andExpect(jsonPath("$.avatarId").value(assignedAvatarId))
                .andReturn();

        assertThat(meResult.getResponse().getContentAsString())
                .doesNotContain("passwordHash")
                .doesNotContain(rawPassword);
    }

    @Test
    void register_duplicateEmail_caseInsensitive_returns409() throws Exception {
        registerCustomer("CaseCheck", "User", "Maria_Santos@example.com", "StrongPass1!");

        String duplicatePayload = """
                {
                  "firstName": "Maria",
                  "lastName": "Clone",
                  "email": "MARIA_SANTOS@EXAMPLE.COM",
                  "mobileNumber": "09171000901",
                  "password": "AnotherPassword1!"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicatePayload))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty())
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }

    @Test
    void register_invalidInput_returns400WithFieldErrors() throws Exception {
        String invalidPayload = """
                {
                  "firstName": "Bad",
                  "lastName": "Input",
                  "email": "not-an-email",
                  "password": "short"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.email").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.password").isNotEmpty())
                .andExpect(jsonPath("$.fieldErrors.mobileNumber").isNotEmpty());
    }

    @Test
    void register_invalidEmail_returns400() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Bad",
                                  "lastName": "Email",
                                  "email": "missing-at-sign",
                                  "mobileNumber": "09175550999",
                                  "password": "StrongPassword1!"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.fieldErrors.email").isNotEmpty())
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());
    }

    @Test
    void register_normalizesFormattedPhilippineMobileNumber_toCanonicalAccountNumber() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Lito",
                                  "lastName": "Format",
                                  "email": "lito.format@example.com",
                                  "mobileNumber": "+63 917-555-0101",
                                  "password": "StrongPassword1!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.accountNumber").value("09175550101"));

        User saved = userRepository.findByUsernameIgnoreCase("lito.format@example.com").orElseThrow();
        BankAccount account = bankAccountRepository.findByUserId(saved.getId()).orElseThrow();
        assertThat(account.getAccountNumber()).isEqualTo("09175550101");
    }

    @Test
    void register_invalidMobileNumber_returns400() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Bad",
                                  "lastName": "Mobile",
                                  "email": "bad.mobile@example.com",
                                  "mobileNumber": "08171234567",
                                  "password": "StrongPassword1!"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message").value(PhilippineMobileNumber.INVALID_MESSAGE))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());
    }

    @Test
    void register_duplicateMobileNumber_normalizedEquivalence_returns409() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "First",
                                  "lastName": "Owner",
                                  "email": "first.owner@example.com",
                                  "mobileNumber": "09175550202",
                                  "password": "StrongPassword1!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.accountNumber").value("09175550202"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Second",
                                  "lastName": "Owner",
                                  "email": "second.owner@example.com",
                                  "mobileNumber": "+63 917 555 0202",
                                  "password": "StrongPassword1!"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());
    }

    @Test
    void login_wrongPassword_returns401WithWittyMessage_andRecordsLoginFailedLog() throws Exception {
        registerCustomer("Pedro", "Penduko", "pedro.p@example.com", "CorrectPass1!");

        String wrongLogin = """
                {
                  "username": "PEDRO.P@EXAMPLE.COM",
                  "password": "WrongPassword99!"
                }
                """;

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wrongLogin))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").value("Nice try. That's not your password."));

        User pedro = userRepository.findByUsernameIgnoreCase("pedro.p@example.com").orElseThrow();
        List<AccountSecurityLog> logs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> pedro.getId().equals(log.getUser() != null ? log.getUser().getId() : null))
                .toList();
        assertThat(logs).extracting(AccountSecurityLog::getEventType)
                .contains(SecurityEventType.LOGIN_FAILED);

        String validLogin = """
                {
                  "username": "pedro.p@example.com",
                  "password": "CorrectPass1!"
                }
                """;
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validLogin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.wittyMessage").value("Welcome back, millionaire!"));
    }

    @Test
    void login_withPhilippineMobileNumber_acceptsCanonicalAndFormattedForms() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Moby",
                                  "lastName": "Login",
                                  "email": "mobile.login@example.com",
                                  "mobileNumber": "09179000111",
                                  "password": "MobilePassword1!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.accountNumber").value("09179000111"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "09179000111",
                                  "password": "MobilePassword1!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("mobile.login@example.com"))
                .andExpect(jsonPath("$.user.accountNumber").value("09179000111"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "+63 917-900-0111",
                                  "password": "MobilePassword1!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.username").value("mobile.login@example.com"))
                .andExpect(jsonPath("$.user.accountNumber").value("09179000111"));
    }

    @Test
    void updateAvatar_persistsValidCatalogAvatar_andRejectsInvalidIdWith400() throws Exception {
        String token = registerCustomer("Ava", "Tar", "ava.tar@example.com", "AvatarPass1!");
        User initialUser = userRepository.findByUsernameIgnoreCase("ava.tar@example.com").orElseThrow();
        assertThat(initialUser.getAvatarId()).isIn(AvatarCatalog.ALL_IDS);

        String targetAvatar = "ocean".equals(initialUser.getAvatarId()) ? "peach" : "ocean";

        mockMvc.perform(put("/api/customer/security/avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "avatarId": "%s" }
                                """.formatted(targetAvatar)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("ava.tar@example.com"))
                .andExpect(jsonPath("$.avatarId").value(targetAvatar));

        assertThat(userRepository.findByUsernameIgnoreCase("ava.tar@example.com").orElseThrow().getAvatarId())
                .isEqualTo(targetAvatar);

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarId").value(targetAvatar));

        mockMvc.perform(put("/api/customer/security/avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "avatarId": "dragon" }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(put("/api/customer/security/avatar")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "avatarId": "   " }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        assertThat(userRepository.findByUsernameIgnoreCase("ava.tar@example.com").orElseThrow().getAvatarId())
                .isEqualTo(targetAvatar);
    }

    @Test
    void logout_incrementsTokenVersion_andImmediatelyRejectsOldJwtWith401() throws Exception {
        String token = registerCustomer("Liza", "Soberano", "liza.logout@example.com", "MyPassword123!");
        User before = userRepository.findByUsernameIgnoreCase("liza.logout@example.com").orElseThrow();
        int initialVersion = before.getTokenVersion();

        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").isNotEmpty())
                .andExpect(jsonPath("$.wittyMessage").value("Leaving already? Your money will miss you."));

        User after = userRepository.findByUsernameIgnoreCase("liza.logout@example.com").orElseThrow();
        assertThat(after.getTokenVersion()).isEqualTo(initialVersion + 1);

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        List<AccountSecurityLog> logs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> after.getId().equals(log.getUser() != null ? log.getUser().getId() : null))
                .toList();
        assertThat(logs).extracting(AccountSecurityLog::getEventType)
                .contains(SecurityEventType.LOGOUT);
    }

    @Test
    void changePassword_returnsFreshJwt_andRevokesPreviousJwt() throws Exception {
        String oldToken = registerCustomer("Ramon", "Magsaysay", "ramon.pw@example.com", "OldPassword1!");

        // Wrong current password rejected with 400
        mockMvc.perform(put("/api/customer/security/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "currentPassword": "WrongCurrent1!",
                                  "newPassword": "NewPassword2!"
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Valid password change returns fresh JWT
        MvcResult changeResult = mockMvc.perform(put("/api/customer/security/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "currentPassword": "OldPassword1!",
                                  "newPassword": "NewPassword2!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andReturn();

        String body = changeResult.getResponse().getContentAsString();
        assertThat(body).doesNotContain("passwordHash").doesNotContain("NewPassword2!");
        String freshToken = objectMapper.readTree(body).get("token").asText();
        assertThat(freshToken).isNotEqualTo(oldToken);

        // Old token immediately revoked
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        // Fresh token works immediately and sees PASSWORD_CHANGED log
        mockMvc.perform(get("/api/customer/security/logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + freshToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].eventType").value("PASSWORD_CHANGED"));

        // Old password no longer works; new password works
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "ramon.pw@example.com", "password": "OldPassword1!" }
                                """))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "ramon.pw@example.com", "password": "NewPassword2!" }
                                """))
                .andExpect(status().isOk());
    }

    @Test
    void roleIsolation_customerRejectedFromAdmin_andAdminRejectedFromCustomer() throws Exception {
        String customerToken = registerCustomer("Carlo", "Cust", "carlo.role@example.com", "CustPass123!");
        String adminToken = loginAs("admin", "Admin@1234");

        // Customer cannot access admin endpoint
        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Admin cannot access customer endpoint
        mockMvc.perform(get("/api/customer/security/logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        // Positive checks verify routes actually exist and authorize properly
        mockMvc.perform(get("/api/admin/dashboard")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUsers").isNumber())
                .andExpect(jsonPath("$.totalTransactions").isNumber());

        mockMvc.perform(get("/api/customer/security/logs")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken))
                .andExpect(status().isOk());

        // Unauthenticated requests return 401 JSON ApiErrorResponse
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());
    }

    @Test
    void disabledUser_cannotLogin_andExistingTokenImmediatelyBlocked() throws Exception {
        String token = registerCustomer("Dina", "Disabled", "dina.disabled@example.com", "DinaPass123!");

        User user = userRepository.findByUsernameIgnoreCase("dina.disabled@example.com").orElseThrow();
        user.deactivate();
        user.incrementTokenVersion();
        userRepository.saveAndFlush(user);

        // Existing token blocked immediately with 403 disabled message
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").value(AccountDisabledException.WITTY_MESSAGE));

        // Login blocked with 403 and records LOGIN_FAILED
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "dina.disabled@example.com", "password": "DinaPass123!" }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.wittyMessage").value(AccountDisabledException.WITTY_MESSAGE));

        List<AccountSecurityLog> logs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> user.getId().equals(log.getUser() != null ? log.getUser().getId() : null))
                .toList();
        assertThat(logs).extracting(AccountSecurityLog::getEventType)
                .contains(SecurityEventType.LOGIN_FAILED);
    }

    @Test
    void seededAdmin_canLogin_andHasNoBankAccount() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "admin", "password": "Admin@1234" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.username").value("admin"))
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andExpect(jsonPath("$.user.accountNumber").value(nullValue()))
                .andExpect(jsonPath("$.user.balance").value(nullValue()))
                .andExpect(jsonPath("$.user.accountStatus").value(nullValue()))
                .andReturn();

        assertThat(result.getResponse().getContentAsString()).doesNotContain("passwordHash");
        User admin = userRepository.findByUsernameIgnoreCase("admin").orElseThrow();
        assertThat(bankAccountRepository.findByUserId(admin.getId())).isEmpty();
    }

    @Test
    void healthEndpoint_isPublic_andReturnsUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.app").value("KabanKo"))
                .andExpect(jsonPath("$.version").value("1.15.1"));

        // CORS preflight allowed for configured origin
        mockMvc.perform(options("/api/auth/login")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, containsString("POST")));
    }

    @Test
    void publicEndpoints_ignoreStaleInvalidBearerToken() throws Exception {
        String staleHeader = "Bearer stale.invalid.token";

        mockMvc.perform(get("/api/health")
                        .header(HttpHeaders.AUTHORIZATION, staleHeader))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(post("/api/auth/register")
                        .header(HttpHeaders.AUTHORIZATION, staleHeader)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "firstName": "Stale",
                                  "lastName": "Caller",
                                  "email": "stale.caller@example.com",
                                  "mobileNumber": "09171000902",
                                  "password": "ValidPassword1!"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty());

        mockMvc.perform(post("/api/auth/login")
                        .header(HttpHeaders.AUTHORIZATION, staleHeader)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "stale.caller@example.com",
                                  "password": "ValidPassword1!"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
    }

    @Test
    void protectedEndpoint_rejectsEmptyMalformedAndExpiredBearerTokensWith401() throws Exception {
        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer "))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());

        Instant now = Instant.now();
        String expiredToken = Jwts.builder()
                .subject("admin")
                .claim("uid", 1L)
                .claim("role", UserRole.ADMIN.name())
                .claim("ver", 0)
                .issuedAt(Date.from(now.minusSeconds(7200)))
                .expiration(Date.from(now.minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(jwtProperties.getSecret().getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();

        mockMvc.perform(get("/api/auth/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").isNotEmpty());
    }

    @Test
    void login_unknownUsername_recordsLoginFailedWithNullUser_andWrongPasswordOnDisabledReturns401() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "Ghost.User@example.com", "password": "AnyPassword1!" }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").value("Nice try. That's not your password."));

        List<AccountSecurityLog> ghostLogs = accountSecurityLogRepository.findAll().stream()
                .filter(log -> "ghost.user@example.com".equals(log.getUsernameAttempted()))
                .toList();
        assertThat(ghostLogs).hasSize(1);
        assertThat(ghostLogs.get(0).getUser()).isNull();
        assertThat(ghostLogs.get(0).getEventType()).isEqualTo(SecurityEventType.LOGIN_FAILED);

        registerCustomer("Nora", "DisabledWrong", "nora.disabled@example.com", "CorrectPass1!");
        User nora = userRepository.findByUsernameIgnoreCase("nora.disabled@example.com").orElseThrow();
        nora.deactivate();
        userRepository.saveAndFlush(nora);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "username": "nora.disabled@example.com", "password": "WrongPassword9!" }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.wittyMessage").value("Nice try. That's not your password."));
    }

    @Test
    void adminSecurity_changesAdminPassword_revokesOldToken_andRecordsLogs() throws Exception {
        String customerToken = registerCustomer("Carlo", "Customer", "carlo.cust@example.com", "CustPass1!");
        mockMvc.perform(put("/api/admin/security/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + customerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "currentPassword": "CustPass1!", "newPassword": "NewCustPass2!" }
                                """))
                .andExpect(status().isForbidden());

        String oldAdminToken = loginAs("admin", "Admin@1234");
        String freshToken = null;
        try {
            // Wrong current password rejected
            mockMvc.perform(put("/api/admin/security/password")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldAdminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    { "currentPassword": "WrongPassword!", "newPassword": "NewAdmin@5678" }
                                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Current password is incorrect."));

            // Valid change rotates tokenVersion and returns fresh JWT
            MvcResult changeResult = mockMvc.perform(put("/api/admin/security/password")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldAdminToken)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    { "currentPassword": "Admin@1234", "newPassword": "NewAdmin@5678" }
                                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.user.role").value("ADMIN"))
                    .andExpect(jsonPath("$.message").value("Password updated successfully."))
                    .andReturn();

            freshToken = objectMapper.readTree(changeResult.getResponse().getContentAsString())
                    .get("token").asText();

            // Old admin token must now be rejected
            mockMvc.perform(get("/api/admin/dashboard")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + oldAdminToken))
                    .andExpect(status().isUnauthorized());

            // Fresh admin token stays authenticated and logs show PASSWORD_CHANGED
            mockMvc.perform(get("/api/admin/security/logs")
                            .header(HttpHeaders.AUTHORIZATION, "Bearer " + freshToken))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].eventType").value("PASSWORD_CHANGED"));

            // New password works for login
            freshToken = loginAs("admin", "NewAdmin@5678");
        } finally {
            // Restore seeded password so sibling tests remain unaffected
            if (freshToken != null) {
                mockMvc.perform(put("/api/admin/security/password")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + freshToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "currentPassword": "NewAdmin@5678", "newPassword": "Admin@1234" }
                                """));
            }
        }
    }

    private String registerCustomer(String firstName, String lastName, String email, String password) throws Exception {
        String mobileNumber = String.format("09171%06d", MOBILE_SEQ.incrementAndGet());
        String payload = """
                {
                  "firstName": "%s",
                  "lastName": "%s",
                  "email": "%s",
                  "mobileNumber": "%s",
                  "password": "%s"
                }
                """.formatted(firstName, lastName, email, mobileNumber, password);

        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("token").asText();
    }

    private String loginAs(String username, String password) throws Exception {
        String payload = """
                {
                  "username": "%s",
                  "password": "%s"
                }
                """.formatted(username, password);

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        return root.get("token").asText();
    }
}
