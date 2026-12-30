package com.anucode.dispensary.config;

import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.repos.*;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.ClinicalTermSeeder;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final TenantRepository tenantRepository;
    private final UserRepository userRepository;
    private final PermissionRepository permissionRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final ClinicalTermSeeder clinicalTermSeeder;

    @Override
    @Transactional
    public void run(String... args) {
        log.info("Initializing test data...");
        
        // Seed permissions
        seedPermissions();
        boolean clinicalTermsPermissionIsNew = createPermissionIfNotExists(
                Permissions.CLINICAL_TERMS_MANAGE, "Manage the clinical term lists (symptoms and diseases)");
        boolean doctorDashboardPermissionIsNew = createPermissionIfNotExists(
                Permissions.DASHBOARD_DOCTOR_VIEW, "See the doctor's own dashboard (My day)");
        boolean ownerDashboardPermissionIsNew = createPermissionIfNotExists(
                Permissions.DASHBOARD_OWNER_VIEW, "See the whole-clinic dashboard (Clinic)");
        boolean visitBookPermissionIsNew = createPermissionIfNotExists(
                Permissions.VISIT_BOOK, "Book a patient (creates the visit and its queue entry together)");
        
        // Seed system roles
        seedSystemRoles();

        // Existing roles are never re-synced, so a new permission is granted once, when it is first created.
        // A later removal by an administrator is therefore respected.
        if (clinicalTermsPermissionIsNew) {
            grantToSystemRoles(Permissions.CLINICAL_TERMS_MANAGE, "DOCTOR", "ADMIN");
        }
        if (doctorDashboardPermissionIsNew) {
            grantToSystemRoles(Permissions.DASHBOARD_DOCTOR_VIEW, "DOCTOR");
        }
        if (ownerDashboardPermissionIsNew) {
            grantToSystemRoles(Permissions.DASHBOARD_OWNER_VIEW, "OWNER");
        }
        if (visitBookPermissionIsNew) {
            grantToSystemRoles(Permissions.VISIT_BOOK, "DOCTOR", "NURSE", "RECEPTIONIST");
        }

        // Admin manages users and roles only: no patient data, so no booking either (bug 9).
        // System roles cannot be edited in the app, so this is safe to run on every startup.
        revokeFromSystemRole("ADMIN", Permissions.PATIENT_VIEW, Permissions.VISIT_BOOK);
        
        // Migrate existing users from old role column to new user_role table
        migrateExistingUsers();
        
        // Create or get HMA001 tenant
        Tenant tenant = createOrGetTenant("HMA001", "Himalaya Medical Associates");
        
        // Create test users for each role
        createUser(tenant, "doctor", "Dr. John Doe", "DOCTOR", "password123");
        createUser(tenant, "nurse", "Jane Smith", "NURSE", "password123");
        createUser(tenant, "pharmacist", "Bob Johnson", "PHARMACIST", "password123");
        createUser(tenant, "admin", "Admin User", "ADMIN", "password123");
        createUser(tenant, "receptionist", "Alice Brown", "RECEPTIONIST", "password123");
        createUser(tenant, "owner", "Clinic Owner", "OWNER", "password123");
        
        // Every clinic receives the starter clinical-term lists once.
        tenantRepository.findAll().forEach(clinicalTermSeeder::seedIfNeeded);

        log.info("Test data initialization complete");
    }

    private Tenant createOrGetTenant(String code, String name) {
        Optional<Tenant> existingTenant = tenantRepository.findByCode(code);
        if (existingTenant.isPresent()) {
            log.info("Tenant {} already exists", code);
            return existingTenant.get();
        }
        
        Tenant tenant = Tenant.builder()
                .code(code)
                .name(name)
                .build();
        tenant = tenantRepository.save(tenant);
        log.info("Created tenant: {} - {}", code, name);
        return tenant;
    }

    private void createUser(Tenant tenant, String username, String fullName, String roleName, String password) {
        Optional<User> existingUser = userRepository.findByUsernameAndTenant(username, tenant);
        if (existingUser.isPresent()) {
            log.info("User {} already exists in tenant {}", username, tenant.getCode());
            return;
        }

        // Get the system role
        Optional<Role> roleOpt = roleRepository.findByNameAndTenantIsNull(roleName);
        if (roleOpt.isEmpty()) {
            log.error("System role {} not found", roleName);
            return;
        }

        // Map role name to DisplayPosition (roles such as OWNER have none, so it stays empty)
        DisplayPosition displayPosition = displayPositionOf(roleName);

        String passwordHash = passwordEncoder.encode(password);
        User.UserBuilder userBuilder = User.builder()
                .tenant(tenant)
                .username(username)
                .fullName(fullName)
                .passwordHash(passwordHash)
                .isActive(true)
                .mustResetPassword(false)
                .roles(Set.of(roleOpt.get()))
                .displayPosition(displayPosition);

        // Set doctorCharge only for doctor user
        if ("doctor".equals(username)) {
            userBuilder.doctorCharge(new BigDecimal("1500.00"));
        }

        User user = userBuilder.build();
        userRepository.save(user);
        log.info("Created user: {} with role: {} and displayPosition: {}", username, roleName, displayPosition);
    }

    private void seedPermissions() {
        // Patients feature permissions
        createPermissionIfNotExists("PATIENT_VIEW", "View patient information");
        createPermissionIfNotExists("PATIENT_EDIT", "Edit patient information");
        createPermissionIfNotExists("PATIENT_DELETE", "Delete patient information");

        // Consults feature permissions
        createPermissionIfNotExists("CONSULT_VIEW", "View consultation information");
        createPermissionIfNotExists("CONSULT_CREATE", "Create new consultation");
        createPermissionIfNotExists("CONSULT_EDIT", "Edit consultation information");

        // Dispensing feature permissions
        createPermissionIfNotExists("PRESCRIPTION_DISPENSE", "Dispense prescriptions");
        createPermissionIfNotExists("PRESCRIPTION_VIEW", "View prescription information");

        // Pharmacy feature permissions
        createPermissionIfNotExists("PHARMACY_MANAGE", "Manage pharmacy inventory and supplies");
        createPermissionIfNotExists("PHARMACY_VIEW", "View pharmacy information");

        // Queues feature permissions
        createPermissionIfNotExists("QUEUE_MANAGE", "Manage patient queues");
        createPermissionIfNotExists("QUEUE_VIEW", "View queue information");
        createPermissionIfNotExists("QUEUE_CHECKIN", "Check-in patients to queue");

        // Visits feature permissions
        createPermissionIfNotExists("VISIT_VIEW", "View visit information");
        createPermissionIfNotExists("VISIT_EDIT", "Edit visit information");

        // Users feature permissions
        createPermissionIfNotExists("USER_MANAGE", "Manage users");
        createPermissionIfNotExists("USER_VIEW", "View user information");

        // Role management permission
        createPermissionIfNotExists("ROLE_MANAGE", "Manage roles and permissions");

        // Billing feature permissions
        createPermissionIfNotExists("BILL_VIEW", "View billing information");
        createPermissionIfNotExists("BILL_MANAGE", "Manage billing information");

        // Discounts feature permissions
        createPermissionIfNotExists("DISCOUNTS_ADD", "Add discounts to bills");

        log.info("Permissions seeded successfully");
    }

    private void seedSystemRoles() {
        // Create system roles with their default permissions (Source of Truth from authorizationStory.md)
        Role adminRole = createSystemRoleIfNotExists("ADMIN", Set.of(
            "USER_VIEW", "USER_MANAGE",
            "ROLE_MANAGE"
        ));

        Role doctorRole = createSystemRoleIfNotExists("DOCTOR", Set.of(
            "PATIENT_VIEW", "PATIENT_EDIT", "PATIENT_DELETE",
            "VISIT_VIEW", "VISIT_EDIT",
            "CONSULT_VIEW", "CONSULT_CREATE", "CONSULT_EDIT",
            "DISCOUNTS_ADD",
            "QUEUE_VIEW", "QUEUE_MANAGE",
            "PRESCRIPTION_VIEW",
            "PHARMACY_VIEW",
            "USER_VIEW"
        ));

        Role nurseRole = createSystemRoleIfNotExists("NURSE", Set.of(
            "PATIENT_VIEW", "PATIENT_EDIT", "PATIENT_DELETE",
            "VISIT_VIEW", "VISIT_EDIT",
            "QUEUE_MANAGE",
            "USER_VIEW"
        ));

        Role pharmacistRole = createSystemRoleIfNotExists("PHARMACIST", Set.of(
            "PRESCRIPTION_VIEW", "PRESCRIPTION_DISPENSE",
            "PHARMACY_MANAGE", "PHARMACY_VIEW",
            "PATIENT_VIEW",
            "VISIT_VIEW", "VISIT_EDIT",
            "USER_VIEW"
        ));

        Role receptionistRole = createSystemRoleIfNotExists("RECEPTIONIST", Set.of(
            "PATIENT_VIEW", "PATIENT_EDIT", "PATIENT_DELETE",
            "VISIT_VIEW", "VISIT_EDIT",
            "QUEUE_VIEW", "QUEUE_MANAGE", "QUEUE_CHECKIN",
            "USER_VIEW"
        ));

        // The clinic owner sees the whole-clinic dashboard. A doctor who owns the clinic holds DOCTOR and OWNER.
        createSystemRoleIfNotExists("OWNER", Set.of(Permissions.DASHBOARD_OWNER_VIEW));

        log.info("System roles seeded successfully");
    }

    private static DisplayPosition displayPositionOf(String roleName) {
        for (DisplayPosition position : DisplayPosition.values()) {
            if (position.name().equals(roleName)) {
                return position;
            }
        }
        return null;
    }

    private void revokeFromSystemRole(String roleName, String... permissionCodes) {
        roleRepository.findByNameAndTenantIsNull(roleName).ifPresent(role -> {
            Set<String> codes = Set.of(permissionCodes);
            Set<Permission> permissions = new HashSet<>(role.getPermissions());
            if (permissions.removeIf(p -> codes.contains(p.getCode()))) {
                role.setPermissions(permissions);
                roleRepository.save(role);
                log.info("Removed {} from system role {}", codes, roleName);
            }
        });
    }

    private void grantToSystemRoles(String permissionCode, String... roleNames) {
        permissionRepository.findByCode(permissionCode).ifPresent(permission -> {
            for (String roleName : roleNames) {
                roleRepository.findByNameAndTenantIsNull(roleName).ifPresent(role -> {
                    Set<Permission> permissions = new HashSet<>(role.getPermissions());
                    if (permissions.add(permission)) {
                        role.setPermissions(permissions);
                        roleRepository.save(role);
                        log.info("Granted {} to system role {}", permissionCode, roleName);
                    }
                });
            }
        });
    }

    /** Creates the permission when missing; returns true if it was created now. */
    private boolean createPermissionIfNotExists(String code, String description) {
        if (permissionRepository.findByCode(code).isEmpty()) {
            Permission permission = Permission.builder()
                    .code(code)
                    .description(description)
                    .build();
            permissionRepository.save(permission);
            log.info("Created permission: {}", code);
            return true;
        }
        return false;
    }

    private Role createSystemRoleIfNotExists(String name, Set<String> permissionCodes) {
        Optional<Role> existingRole = roleRepository.findByNameAndTenantIsNull(name);
        if (existingRole.isPresent()) {
            return existingRole.get();
        }

        Set<Permission> permissions = Set.copyOf(permissionRepository.findAll().stream()
                .filter(p -> permissionCodes.contains(p.getCode()))
                .toList());

        Role role = Role.builder()
                .name(name)
                .isSystem(true)
                .tenant(null)
                .permissions(permissions)
                .build();
        role = roleRepository.save(role);
        log.info("Created system role: {} with {} permissions", name, permissions.size());
        return role;
    }

    private void migrateExistingUsers() {
        // This migration is for users created before the role-permission system
        // Since we removed the old role column, new users will be created with the new system
        // This is a no-op for fresh databases
        log.info("User migration check complete");

        // Set default displayPosition for existing users who don't have one
        List<User> usersWithoutDisplayPosition = userRepository.findAll().stream()
                .filter(user -> user.getDisplayPosition() == null)
                .toList();

        if (!usersWithoutDisplayPosition.isEmpty()) {
            log.info("Setting default displayPosition for {} existing users", usersWithoutDisplayPosition.size());
            for (User user : usersWithoutDisplayPosition) {
                // Use the first role that has a matching position; roles such as OWNER have none
                user.getRoles().stream()
                        .map(role -> displayPositionOf(role.getName()))
                        .filter(java.util.Objects::nonNull)
                        .findFirst()
                        .ifPresent(displayPosition -> {
                            user.setDisplayPosition(displayPosition);
                            userRepository.save(user);
                            log.info("Set displayPosition to {} for user {}", displayPosition, user.getUsername());
                        });
            }
        }
    }
}
