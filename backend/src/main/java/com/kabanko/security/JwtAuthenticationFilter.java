package com.kabanko.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.kabanko.domain.entity.User;
import com.kabanko.exception.AccountDisabledException;
import com.kabanko.repository.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Optional;
import java.util.Set;

public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";
    private static final Set<String> PUBLIC_PATHS = Set.of(
            "/api/health",
            "/api/auth/login",
            "/api/auth/register"
    );

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            ObjectMapper objectMapper
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (HttpMethod.OPTIONS.matches(request.getMethod())) {
            return true;
        }
        String path = request.getServletPath();
        if (path == null || path.isEmpty()) {
            String uri = request.getRequestURI();
            String contextPath = request.getContextPath();
            path = (contextPath != null && !contextPath.isEmpty() && uri.startsWith(contextPath))
                    ? uri.substring(contextPath.length())
                    : uri;
        }
        return PUBLIC_PATHS.contains(path);
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (token.isEmpty()) {
            RestAuthenticationEntryPoint.writeError(
                    response,
                    objectMapper,
                    HttpStatus.UNAUTHORIZED,
                    "Missing bearer token.",
                    "Show your KabanKo pass first — no sneaking into the vault."
            );
            return;
        }

        JwtService.JwtClaims claims;
        try {
            claims = jwtService.parseAndValidate(token);
        } catch (JwtException | IllegalArgumentException ex) {
            RestAuthenticationEntryPoint.writeError(
                    response,
                    objectMapper,
                    HttpStatus.UNAUTHORIZED,
                    "Invalid or expired token.",
                    "Your vault pass expired or looks sketchy. Log in again."
            );
            return;
        }

        Optional<User> userOpt = userRepository.findById(claims.userId());
        if (userOpt.isEmpty()) {
            RestAuthenticationEntryPoint.writeError(
                    response,
                    objectMapper,
                    HttpStatus.UNAUTHORIZED,
                    "Invalid authentication token.",
                    "Your vault pass doesn't match any account on file."
            );
            return;
        }

        User user = userOpt.get();
        if (!user.isActive()) {
            RestAuthenticationEntryPoint.writeError(
                    response,
                    objectMapper,
                    HttpStatus.FORBIDDEN,
                    "Account is disabled.",
                    AccountDisabledException.WITTY_MESSAGE
            );
            return;
        }

        if (claims.tokenVersion() != user.getTokenVersion() || claims.role() != user.getRole()) {
            RestAuthenticationEntryPoint.writeError(
                    response,
                    objectMapper,
                    HttpStatus.UNAUTHORIZED,
                    "Session has been revoked. Please log in again.",
                    "That pass was already stamped out. Log in again for a fresh one."
            );
            return;
        }

        KaBankoUserDetails userDetails = new KaBankoUserDetails(user);
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
        SecurityContextHolder.getContext().setAuthentication(authentication);

        filterChain.doFilter(request, response);
    }
}
