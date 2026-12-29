package com.anucode.dispensary.filters;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.services.JwtTokenService;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/** A restricted (must change password) token reaches only change-password, me and logout. */
class JwtAuthenticationFilterTest {

    private JwtTokenService tokens;
    private JwtAuthenticationFilter filter;
    private User user;
    private final UUID tenantId = UUID.randomUUID();

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair pair = generator.generateKeyPair();
        tokens = new JwtTokenService((RSAPrivateKey) pair.getPrivate(), (RSAPublicKey) pair.getPublic());
        filter = new JwtAuthenticationFilter(tokens);
        user = new User();
        user.setId(UUID.randomUUID());
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        TenantContext.clear();
    }

    private Result call(String method, String path, String token) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return new Result(response, chain);
    }

    private record Result(MockHttpServletResponse response, MockFilterChain chain) {
        boolean passed() { return chain.getRequest() != null; }
    }

    @Test
    void restrictedTokenIsRefusedOnEndpointsWithoutAPermissionCheck() throws Exception {
        String restricted = tokens.generateAccessToken(user, tenantId, List.of(), true);
        for (String[] call : new String[][]{{"GET", "/bills"}, {"POST", "/tenants"}, {"GET", "/patients"}}) {
            Result result = call(call[0], call[1], restricted);
            assertFalse(result.passed(), call[1]);
            assertEquals(403, result.response().getStatus(), call[1]);
            assertTrue(result.response().getContentAsString().contains("Change your password first"), call[1]);
        }
    }

    @Test
    void restrictedTokenReachesChangePasswordAndMe() throws Exception {
        String restricted = tokens.generateAccessToken(user, tenantId, List.of(), true);
        assertTrue(call("POST", "/api/auth/change-password", restricted).passed());
        assertTrue(call("GET", "/api/auth/me", restricted).passed());
    }

    @Test
    void normalTokenPassesWithItsPermissions() throws Exception {
        String normal = tokens.generateAccessToken(user, tenantId, List.of("PATIENT_VIEW"));
        FilterChain[] seen = new FilterChain[1];
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/bills");
        request.addHeader("Authorization", "Bearer " + normal);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, (req, res) -> {
            var auth = SecurityContextHolder.getContext().getAuthentication();
            assertNotNull(auth);
            assertEquals("PATIENT_VIEW", auth.getAuthorities().iterator().next().getAuthority());
            seen[0] = new MockFilterChain();
        });
        assertNotNull(seen[0]);
        assertEquals(200, response.getStatus());
    }
}
