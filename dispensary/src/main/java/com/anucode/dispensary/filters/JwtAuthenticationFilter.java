package com.anucode.dispensary.filters;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.services.JwtTokenService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenService jwtTokenService;

    /** The only paths a restricted (must change password) token may reach. */
    static final Set<String> PASSWORD_CHANGE_ALLOWED = Set.of(
            "/api/auth/change-password", "/api/auth/me", "/api/auth/logout");
    static final String PASSWORD_CHANGE_MESSAGE = "Change your password first";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String path = request.getRequestURI();

        // Skip JWT validation for public auth endpoints and H2 console
        if (path.startsWith("/h2-console") || path.startsWith("/error") ||
            path.equals("/api/auth/login") || path.equals("/api/auth/refresh") || path.equals("/api/auth/logout")) {
            filterChain.doFilter(request, response);
            return;
        }

        // Extract Authorization header
        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            // Validate token and extract claims (parsed once)
            Claims claims = jwtTokenService.extractClaims(token);
            UUID userId = UUID.fromString(claims.getSubject());
            UUID tenantId = UUID.fromString(claims.get("tenantId", String.class));
            @SuppressWarnings("unchecked")
            List<String> permissions = claims.get("permissions", List.class);

            // A user who must change their password may only change it, read themselves or log out.
            // Checked here, not by permissions alone, because some endpoints have no permission check (bug 8).
            if (jwtTokenService.isPasswordChangeRequired(claims) && !PASSWORD_CHANGE_ALLOWED.contains(path)) {
                SecurityContextHolder.clearContext();
                TenantContext.clear();
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType("application/json");
                response.getWriter().write("{\"error\":\"" + PASSWORD_CHANGE_MESSAGE + "\",\"code\":\"PASSWORD_CHANGE_REQUIRED\"}");
                return;
            }

            // Set tenant context
            TenantContext.setTenantId(tenantId.toString());
            TenantContext.setCurrentUser(userId);

            // Create authentication token with one authority per permission
            var authorities = (permissions == null ? List.<String>of() : permissions).stream()
                    .map(SimpleGrantedAuthority::new)
                    .collect(Collectors.toList());

            UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                    userId,
                    null,
                    authorities
            );

            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));

            // Set authentication in SecurityContext
            SecurityContextHolder.getContext().setAuthentication(authentication);

        } catch (Exception e) {
            // Invalid token - clear context and continue
            SecurityContextHolder.clearContext();
            TenantContext.clear();
        }

        try {
            filterChain.doFilter(request, response);
        } finally {
            // Clear tenant context after request
            TenantContext.clear();
        }
    }
}
