package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.TemporaryPasswordResponse;
import com.anucode.dispensary.dtos.UserRequestDto;
import com.anucode.dispensary.dtos.UserResponseDto;
import com.anucode.dispensary.entities.PasswordResetAudit;
import com.anucode.dispensary.entities.Role;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.UserAlreadyExistsException;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.repos.PasswordResetAuditRepository;
import com.anucode.dispensary.repos.RoleRepository;
import com.anucode.dispensary.repos.TenantRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.security.PasswordPolicy;
import com.anucode.dispensary.services.serviceImpl.UserServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.modelmapper.ModelMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class UserServiceImplTest {

    @Mock UserRepository userRepository;
    @Mock TenantRepository tenantRepository;
    @Mock RoleRepository roleRepository;
    @Mock RefreshSessionService refreshSessionService;
    @Mock PasswordResetAuditRepository auditRepository;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private UserServiceImpl service;
    private Tenant tenant;
    private User admin;
    private User nurse;

    @BeforeEach
    void setUp() {
        service = new UserServiceImpl(userRepository, new ModelMapper(), tenantRepository, roleRepository,
                encoder, refreshSessionService, auditRepository);
        tenant = new Tenant();
        tenant.setId(UUID.randomUUID());
        admin = user("admin", "Clinic Admin", tenant);
        nurse = user("nurse", "Nurse Nimali", tenant);
        when(tenantRepository.findById(tenant.getId())).thenReturn(Optional.of(tenant));
        when(userRepository.save(any(User.class))).thenAnswer(i -> i.getArgument(0));
    }

    private User user(String username, String name, Tenant t) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setUsername(username);
        u.setFullName(name);
        u.setTenant(t);
        u.setRoles(new HashSet<>());
        u.setPasswordHash(encoder.encode("password123"));
        u.setIsActive(true);
        u.setMustResetPassword(false);
        when(userRepository.findById(u.getId())).thenReturn(Optional.of(u));
        return u;
    }

    private UserRequestDto request(String username) {
        Role nurseRole = new Role();
        nurseRole.setId(UUID.randomUUID());
        nurseRole.setName("NURSE");
        return UserRequestDto.builder().username(username).fullName("New Nurse").email("n@example.com")
                .phone("0770000002").roles(Set.of(nurseRole)).build();
    }

    @Test
    void createGivesATemporaryPasswordThatMatchesTheStoredHash() {
        UserResponseDto created = service.createUser(tenant.getId(), request("newnurse"));

        ArgumentCaptor<User> saved = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(saved.capture());
        assertNotNull(created.getTemporaryPassword());
        assertTrue(PasswordPolicy.validate(created.getTemporaryPassword(), "newnurse").isEmpty());
        assertTrue(encoder.matches(created.getTemporaryPassword(), saved.getValue().getPasswordHash()));
        assertNotEquals(created.getTemporaryPassword(), saved.getValue().getPasswordHash());
        assertTrue(saved.getValue().getMustResetPassword());
        assertTrue(created.getMustChangePassword());
        assertTrue(created.getIsActive());
    }

    @Test
    void duplicateUsernameIsAConflict() {
        when(userRepository.existsByTenantIdAndUsername(tenant.getId(), "nurse")).thenReturn(true);
        assertThrows(UserAlreadyExistsException.class, () -> service.createUser(tenant.getId(), request("nurse")));
    }

    @Test
    void listAndGetNeverCarryATemporaryPassword() {
        UserResponseDto dto = service.getUserById(tenant.getId(), nurse.getId());
        assertNull(dto.getTemporaryPassword());
        assertFalse(dto.getMustChangePassword());
        assertTrue(dto.getIsActive());
    }

    @Test
    void resetForcesAChangeRevokesSessionsAndIsRecorded() {
        TemporaryPasswordResponse response = service.resetPassword(tenant.getId(), nurse.getId(), admin.getId());

        assertTrue(encoder.matches(response.getTemporaryPassword(), nurse.getPasswordHash()));
        assertFalse(encoder.matches("password123", nurse.getPasswordHash()));
        assertTrue(nurse.getMustResetPassword());
        verify(refreshSessionService).revokeByUserId(nurse.getId());

        ArgumentCaptor<PasswordResetAudit> audit = ArgumentCaptor.forClass(PasswordResetAudit.class);
        verify(auditRepository).save(audit.capture());
        assertSame(nurse, audit.getValue().getUser());
        assertEquals(admin.getId(), audit.getValue().getResetById());
        assertEquals("Clinic Admin", audit.getValue().getResetByName());
        assertNotNull(audit.getValue().getResetAt());
    }

    @Test
    void anotherClinicsUserIsNotFound() {
        Tenant other = new Tenant();
        other.setId(UUID.randomUUID());
        User stranger = user("stranger", "Other Clinic", other);

        assertThrows(UserNotFoundException.class, () -> service.resetPassword(tenant.getId(), stranger.getId(), admin.getId()));
        assertThrows(UserNotFoundException.class, () -> service.setActive(tenant.getId(), stranger.getId(), false, admin.getId()));
        verify(refreshSessionService, never()).revokeByUserId(any());
        verify(auditRepository, never()).save(any());
    }

    @Test
    void deactivateBlocksAndRevokesSessions() {
        UserResponseDto dto = service.setActive(tenant.getId(), nurse.getId(), false, admin.getId());

        assertFalse(nurse.getIsActive());
        assertFalse(dto.getIsActive());
        verify(refreshSessionService).revokeByUserId(nurse.getId());
    }

    @Test
    void activateRestoresTheUser() {
        nurse.setIsActive(false);
        UserResponseDto dto = service.setActive(tenant.getId(), nurse.getId(), true, admin.getId());
        assertTrue(nurse.getIsActive());
        assertTrue(dto.getIsActive());
    }

    @Test
    void adminCannotDeactivateThemselves() {
        assertThrows(InvalidRequestException.class, () -> service.setActive(tenant.getId(), admin.getId(), false, admin.getId()));
        assertTrue(admin.getIsActive());
    }
}
