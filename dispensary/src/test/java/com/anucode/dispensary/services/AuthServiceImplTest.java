package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.AuthResponse;
import com.anucode.dispensary.dtos.ChangePasswordRequest;
import com.anucode.dispensary.dtos.LoginRequest;
import com.anucode.dispensary.dtos.RefreshRequest;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.exception.AuthenticationFailedException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.repos.PasswordResetAuditRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.services.serviceImpl.AuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AuthServiceImplTest {

    @Mock TenantService tenantService;
    @Mock UserRepository userRepository;
    @Mock JwtTokenService jwtTokenService;
    @Mock RefreshSessionService refreshSessionService;
    @Mock PasswordResetAuditRepository auditRepository;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private AuthServiceImpl service;
    private Tenant tenant;
    private User user;

    @BeforeEach
    void setUp() {
        service = new AuthServiceImpl(tenantService, userRepository, encoder, jwtTokenService, refreshSessionService, auditRepository);
        tenant = new Tenant();
        tenant.setId(UUID.randomUUID());
        tenant.setCode("HMA001");

        Permission view = new Permission();
        view.setCode("PATIENT_VIEW");
        Role role = new Role();
        role.setName("DOCTOR");
        role.setPermissions(Set.of(view));

        user = new User();
        user.setId(UUID.randomUUID());
        user.setTenant(tenant);
        user.setUsername("hemantha");
        user.setFullName("Dr. Hemantha");
        user.setRoles(Set.of(role));
        user.setPasswordHash(encoder.encode("Temp#Pass12"));
        user.setIsActive(true);
        user.setMustResetPassword(true);

        when(tenantService.findByCode("HMA001")).thenReturn(Optional.of(tenant));
        when(userRepository.findByUsernameAndTenant("hemantha", tenant)).thenReturn(Optional.of(user));
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(jwtTokenService.generateRefreshToken()).thenReturn("refresh");
        when(jwtTokenService.generateAccessToken(any(), any(), anyList(), anyBoolean())).thenReturn("access");
    }

    private AuthResponse login(String password) {
        return service.login(new LoginRequest("hemantha", password, "HMA001"));
    }

    @Test
    void loginThatNeedsAChangeGetsARestrictedTokenWithNoPermissions() {
        AuthResponse response = login("Temp#Pass12");

        assertTrue(response.getUser().isMustChangePassword());
        assertEquals(List.of(), response.getUser().getPermissions());
        verify(jwtTokenService).generateAccessToken(user, tenant.getId(), List.of(), true);
    }

    @Test
    void loginNamesWhoResetThePassword() {
        LocalDateTime at = LocalDateTime.of(2026, 12, 29, 10, 0);
        when(auditRepository.findFirstByUserIdOrderByResetAtDesc(user.getId())).thenReturn(Optional.of(
                PasswordResetAudit.builder().resetByName("Clinic Admin").resetAt(at).build()));

        AuthResponse response = login("Temp#Pass12");

        assertEquals("Clinic Admin", response.getUser().getPasswordResetBy());
        assertEquals(at, response.getUser().getPasswordResetAt());
    }

    @Test
    void normalLoginGetsFullPermissions() {
        user.setMustResetPassword(false);

        AuthResponse response = login("Temp#Pass12");

        assertFalse(response.getUser().isMustChangePassword());
        assertEquals(List.of("PATIENT_VIEW"), response.getUser().getPermissions());
        verify(jwtTokenService).generateAccessToken(user, tenant.getId(), List.of("PATIENT_VIEW"), false);
    }

    @Test
    void wrongPasswordAndUnknownUserGiveTheSameMessage() {
        AuthenticationFailedException wrong = assertThrows(AuthenticationFailedException.class, () -> login("Wrong#Pass1"));
        AuthenticationFailedException unknown = assertThrows(AuthenticationFailedException.class,
                () -> service.login(new LoginRequest("nobody", "Wrong#Pass1", "HMA001")));
        assertEquals(wrong.getMessage(), unknown.getMessage());
    }

    @Test
    void userWithoutAPasswordCannotLogIn() {
        user.setPasswordHash(null);
        assertThrows(AuthenticationFailedException.class, () -> login("anything"));
    }

    @Test
    void disabledUserIsRefused() {
        user.setIsActive(false);
        AuthenticationFailedException ex = assertThrows(AuthenticationFailedException.class, () -> login("Temp#Pass12"));
        assertEquals("User account is disabled", ex.getMessage());
    }

    @Test
    void refreshKeepsTheRestriction() {
        RefreshSession session = RefreshSession.builder().user(user).tenant(tenant).build();
        when(refreshSessionService.validateAndRotate(eq("old"), anyString()))
                .thenReturn(new RefreshSessionService.RefreshTokenResult("new", session));

        AuthResponse response = service.refresh(new RefreshRequest("old"));

        assertTrue(response.getUser().isMustChangePassword());
        verify(jwtTokenService).generateAccessToken(user, tenant.getId(), List.of(), true);
    }

    @Test
    void changePasswordWithAWrongCurrentPasswordIsRefused() {
        InvalidRequestException ex = assertThrows(InvalidRequestException.class,
                () -> service.changePassword(user.getId(), new ChangePasswordRequest("Wrong#Pass1", "Brand#New22")));
        assertEquals("Current password is incorrect", ex.getMessage());
    }

    @Test
    void changePasswordListsTheBrokenRules() {
        InvalidRequestException ex = assertThrows(InvalidRequestException.class,
                () -> service.changePassword(user.getId(), new ChangePasswordRequest("Temp#Pass12", "short")));
        assertTrue(ex.getMessage().contains("at least 8 characters"));
        assertTrue(ex.getMessage().contains("a symbol"));
    }

    @Test
    void changePasswordMustDifferFromTheCurrentOne() {
        assertThrows(InvalidRequestException.class,
                () -> service.changePassword(user.getId(), new ChangePasswordRequest("Temp#Pass12", "Temp#Pass12")));
    }

    @Test
    void validChangeClearsTheFlagRevokesSessionsAndGivesFullPermissions() {
        AuthResponse response = service.changePassword(user.getId(), new ChangePasswordRequest("Temp#Pass12", "Brand#New22"));

        assertFalse(user.getMustResetPassword());
        assertTrue(encoder.matches("Brand#New22", user.getPasswordHash()));
        assertFalse(encoder.matches("Temp#Pass12", user.getPasswordHash()));
        assertFalse(response.getUser().isMustChangePassword());
        assertEquals(List.of("PATIENT_VIEW"), response.getUser().getPermissions());
        verify(refreshSessionService).revokeByUserId(user.getId());
        verify(refreshSessionService).create(user, "refresh", "web-client");
    }
}
