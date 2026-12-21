package com.anucode.dispensary.config;

import com.anucode.dispensary.entities.Permission;
import com.anucode.dispensary.entities.Role;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.repos.PermissionRepository;
import com.anucode.dispensary.repos.RoleRepository;
import com.anucode.dispensary.repos.TenantRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.ClinicalTermSeeder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * Runs the start-up seeding against in-memory stand-ins for the repositories, as if the backend
 * started twice on the same database.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class DataInitializerDashboardTest {

    @Mock TenantRepository tenantRepository;
    @Mock UserRepository userRepository;
    @Mock PermissionRepository permissionRepository;
    @Mock RoleRepository roleRepository;
    @Mock PasswordEncoder passwordEncoder;
    @Mock ClinicalTermSeeder clinicalTermSeeder;

    final Map<String, Permission> permissions = new HashMap<>();
    final Map<String, Role> roles = new HashMap<>();
    final Map<String, User> users = new HashMap<>();
    final Map<String, Tenant> tenants = new HashMap<>();

    DataInitializer initializer;

    @BeforeEach
    void setUp() {
        when(permissionRepository.findByCode(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(permissions.get(inv.<String>getArgument(0))));
        when(permissionRepository.findAll()).thenAnswer(inv -> new ArrayList<>(permissions.values()));
        when(permissionRepository.save(any(Permission.class))).thenAnswer(inv -> {
            Permission p = inv.getArgument(0);
            permissions.put(p.getCode(), p);
            return p;
        });

        when(roleRepository.findByNameAndTenantIsNull(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(roles.get(inv.<String>getArgument(0))));
        when(roleRepository.save(any(Role.class))).thenAnswer(inv -> {
            Role r = inv.getArgument(0);
            roles.put(r.getName(), r);
            return r;
        });

        when(tenantRepository.findByCode(anyString()))
                .thenAnswer(inv -> Optional.ofNullable(tenants.get(inv.<String>getArgument(0))));
        when(tenantRepository.save(any(Tenant.class))).thenAnswer(inv -> {
            Tenant t = inv.getArgument(0);
            t.setId(UUID.randomUUID());
            tenants.put(t.getCode(), t);
            return t;
        });
        when(tenantRepository.findAll()).thenAnswer(inv -> new ArrayList<>(tenants.values()));

        when(userRepository.findByUsernameAndTenant(anyString(), any(Tenant.class)))
                .thenAnswer(inv -> Optional.ofNullable(users.get(inv.<String>getArgument(0))));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            users.put(u.getUsername(), u);
            return u;
        });
        when(userRepository.findAll()).thenAnswer(inv -> new ArrayList<>(users.values()));
        when(passwordEncoder.encode(anyString())).thenReturn("hash");

        initializer = new DataInitializer(tenantRepository, userRepository, permissionRepository,
                roleRepository, passwordEncoder, clinicalTermSeeder);
    }

    private boolean roleHas(String roleName, String permissionCode) {
        return roles.get(roleName).getPermissions().stream().anyMatch(p -> p.getCode().equals(permissionCode));
    }

    @Test
    void doctorsGetMyDayAndTheOwnerRoleGetsClinic() {
        initializer.run();

        assertTrue(roleHas("DOCTOR", Permissions.DASHBOARD_DOCTOR_VIEW));
        assertFalse(roleHas("DOCTOR", Permissions.DASHBOARD_OWNER_VIEW));
        assertTrue(roleHas("OWNER", Permissions.DASHBOARD_OWNER_VIEW));
        assertTrue(roles.get("OWNER").getIsSystem());
        for (String other : List.of("ADMIN", "NURSE", "PHARMACIST", "RECEPTIONIST")) {
            assertFalse(roleHas(other, Permissions.DASHBOARD_DOCTOR_VIEW), other);
            assertFalse(roleHas(other, Permissions.DASHBOARD_OWNER_VIEW), other);
        }
    }

    @Test
    void aDemoOwnerUserIsSeededWithOnlyTheOwnerRole() {
        initializer.run();

        User owner = users.get("owner");
        assertNotNull(owner);
        assertEquals(Set.of("OWNER"), owner.getRoles().stream().map(Role::getName).collect(java.util.stream.Collectors.toSet()));
        assertNull(owner.getDisplayPosition(), "OWNER has no display position");
    }

    @Test
    void anExistingDatabaseGetsTheDoctorPermissionOnTheNextStart() {
        // A database from before the dashboards: roles exist, the dashboard permissions do not
        initializer.run();
        roles.get("DOCTOR").setPermissions(new HashSet<>(roles.get("DOCTOR").getPermissions().stream()
                .filter(p -> !p.getCode().equals(Permissions.DASHBOARD_DOCTOR_VIEW)).toList()));
        permissions.remove(Permissions.DASHBOARD_DOCTOR_VIEW);

        initializer.run();

        assertTrue(roleHas("DOCTOR", Permissions.DASHBOARD_DOCTOR_VIEW));
    }

    @Test
    void aPermissionRemovedByAnAdministratorIsNotGrantedAgain() {
        initializer.run();
        // The administrator takes My day away from doctors, and Clinic away from owners
        roles.get("DOCTOR").setPermissions(new HashSet<>(roles.get("DOCTOR").getPermissions().stream()
                .filter(p -> !p.getCode().equals(Permissions.DASHBOARD_DOCTOR_VIEW)).toList()));
        roles.get("OWNER").setPermissions(new HashSet<>());

        initializer.run();

        assertFalse(roleHas("DOCTOR", Permissions.DASHBOARD_DOCTOR_VIEW));
        assertFalse(roleHas("OWNER", Permissions.DASHBOARD_OWNER_VIEW));
    }
}
