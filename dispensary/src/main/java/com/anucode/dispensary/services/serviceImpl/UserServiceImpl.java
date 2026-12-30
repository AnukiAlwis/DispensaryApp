package com.anucode.dispensary.services.serviceImpl;


import com.anucode.dispensary.dtos.UserRequestDto;
import com.anucode.dispensary.dtos.UserResponseDto;
import com.anucode.dispensary.entities.Role;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.dtos.TemporaryPasswordResponse;
import com.anucode.dispensary.entities.PasswordResetAudit;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.TenantMismatchException;
import com.anucode.dispensary.exception.UserAlreadyExistsException;
import com.anucode.dispensary.repos.PasswordResetAuditRepository;
import com.anucode.dispensary.security.PasswordPolicy;
import com.anucode.dispensary.services.RefreshSessionService;
import org.springframework.security.crypto.password.PasswordEncoder;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.repos.RoleRepository;
import com.anucode.dispensary.repos.TenantRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.services.UserService;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

    private final ModelMapper modelMapper;

    private final TenantRepository tenantRepository;

    private final RoleRepository roleRepository;

    private final PasswordEncoder passwordEncoder;

    private final RefreshSessionService refreshSessionService;

    private final PasswordResetAuditRepository passwordResetAuditRepository;

    public UserServiceImpl(UserRepository userRepository, ModelMapper modelMapper, TenantRepository tenantRepository,
                           RoleRepository roleRepository, PasswordEncoder passwordEncoder,
                           RefreshSessionService refreshSessionService,
                           PasswordResetAuditRepository passwordResetAuditRepository) {
        this.userRepository = userRepository;
        this.modelMapper = modelMapper;
        this.tenantRepository = tenantRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.refreshSessionService = refreshSessionService;
        this.passwordResetAuditRepository = passwordResetAuditRepository;
    }

    @Override
    public UserResponseDto createUser(UUID tenantId, UserRequestDto requestDto) {
        if (userRepository.existsByTenantIdAndUsername(tenantId, requestDto.getUsername())) {
            throw new UserAlreadyExistsException("Username already exists for this tenant");
        }
        User user = modelMapper.map(requestDto, User.class);

        Tenant tenant = tenantRepository.findById(tenantId)
                .orElseThrow(() -> new TenantMismatchException("Tenant mismatch"));
        user.setTenant(tenant);

        // Set roles from request
        if (requestDto.getRoles() != null && !requestDto.getRoles().isEmpty()) {
            user.setRoles(requestDto.getRoles());
        }

        // Set displayPosition from request
        user.setDisplayPosition(requestDto.getDisplayPosition());

        // The admin never chooses the user's password: a temporary one is generated, shown once,
        // and must be changed at first login. Only its hash is stored.
        String temporaryPassword = PasswordPolicy.generateTemporary();
        user.setPasswordHash(passwordEncoder.encode(temporaryPassword));
        user.setMustResetPassword(true);
        user.setIsActive(true);

        user.setCreatedAt(LocalDateTime.now());
        userRepository.save(user);
        UserResponseDto dto = mapToDto(user);
        dto.setTemporaryPassword(temporaryPassword);
        return dto;
    }

    @Override
    public TemporaryPasswordResponse resetPassword(UUID tenantId, UUID userId, UUID resetById) {
        User user = findInTenant(tenantId, userId);

        String temporaryPassword = PasswordPolicy.generateTemporary();
        user.setPasswordHash(passwordEncoder.encode(temporaryPassword));
        user.setMustResetPassword(true);
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);

        // Signed out everywhere: refresh tokens stop working now, the access token ends within 10 minutes
        refreshSessionService.revokeByUserId(user.getId());

        String resetByName = resetById == null ? null
                : userRepository.findById(resetById).map(User::getFullName).orElse(null);
        passwordResetAuditRepository.save(PasswordResetAudit.builder()
                .tenant(user.getTenant())
                .user(user)
                .resetById(resetById)
                .resetByName(resetByName)
                .resetAt(LocalDateTime.now())
                .build());

        return new TemporaryPasswordResponse(temporaryPassword);
    }

    @Override
    public UserResponseDto setActive(UUID tenantId, UUID userId, boolean active, UUID actingUserId) {
        User user = findInTenant(tenantId, userId);
        if (!active && user.getId().equals(actingUserId)) {
            throw new InvalidRequestException("You cannot deactivate your own account");
        }
        user.setIsActive(active);
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);
        if (!active) {
            // Signed out: refresh tokens stop working now, the access token ends within 10 minutes
            refreshSessionService.revokeByUserId(user.getId());
        }
        return mapToDto(user);
    }

    /** A user of another clinic is answered as not found, like any other cross-clinic access. */
    private User findInTenant(UUID tenantId, UUID userId) {
        return userRepository.findById(userId)
                .filter(u -> u.getTenant() != null && u.getTenant().getId().equals(tenantId))
                .orElseThrow(() -> new UserNotFoundException("User with ID " + userId + " not found"));
    }

    @Override
    public UserResponseDto getUserById(UUID tenantId, UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User with ID " + userId + " not found"));
        if (!user.getTenant().getId().equals(tenantId)) {
            throw new TenantMismatchException("Tenant mismatch");
        }
        return mapToDto(user);
    }

    @Override
    public UserResponseDto updateUser(UUID tenantId, UUID userId, UserRequestDto requestDto) {
        User existingUser = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User with ID " + userId + " not found"));

        if (!existingUser.getTenant().getId().equals(tenantId)) {
            throw new TenantMismatchException("Tenant mismatch");
        }

        // username NOT facilitated to update

        if (requestDto.getFullName() != null) {
            existingUser.setFullName(requestDto.getFullName());
        }
        if (requestDto.getEmail() != null) {
            existingUser.setEmail(requestDto.getEmail());
        }
        if (requestDto.getPhone() != null) {
            existingUser.setPhone(requestDto.getPhone());
        }
        if (requestDto.getDoctorCharge() != null) {
            existingUser.setDoctorCharge(requestDto.getDoctorCharge());
        }

        // Update roles if provided
        if (requestDto.getRoles() != null && !requestDto.getRoles().isEmpty()) {
            existingUser.setRoles(requestDto.getRoles());
        }

        // Update displayPosition if provided
        if (requestDto.getDisplayPosition() != null) {
            existingUser.setDisplayPosition(requestDto.getDisplayPosition());
        }

        existingUser.setUpdatedAt(LocalDateTime.now());
        userRepository.save(existingUser);
        return mapToDto(existingUser);

    }

    @Override
    public List<UserResponseDto> getAllUsers(UUID tenantId, List<String> roles) {
        List<User> users = userRepository.findAllByTenantId(tenantId);

        // Filter by roles if provided
        if (roles != null && !roles.isEmpty()) {
            users = users.stream()
                    .filter(user -> user.getRoles().stream()
                            .anyMatch(role -> roles.contains(role.getName())))
                    .collect(Collectors.toList());
        }

        return users.stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Override
    public void assignRole(UUID tenantId, UUID userId, UUID roleId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User with ID " + userId + " not found"));

        if (!user.getTenant().getId().equals(tenantId)) {
            throw new TenantMismatchException("Tenant mismatch");
        }

        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new RuntimeException("Role with ID " + roleId + " not found"));

        // Validate custom role's tenant matches user's tenant
        if (role.getTenant() != null && !role.getTenant().getId().equals(tenantId)) {
            throw new TenantMismatchException("Cannot assign role from different tenant");
        }

        user.getRoles().add(role);
        userRepository.save(user);
    }

    @Override
    public void unassignRole(UUID tenantId, UUID userId, UUID roleId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User with ID " + userId + " not found"));

        if (!user.getTenant().getId().equals(tenantId)) {
            throw new TenantMismatchException("Tenant mismatch");
        }

        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new RuntimeException("Role with ID " + roleId + " not found"));

        // Prevent removing a user's last role
        if (user.getRoles().size() <= 1) {
            throw new IllegalStateException("Cannot remove user's last role");
        }

        user.getRoles().remove(role);
        userRepository.save(user);
    }

    private UserResponseDto mapToDto(User user) {
        UserResponseDto dto = modelMapper.map(user, UserResponseDto.class);
        
        // Map roles to role names
        List<String> roleNames = user.getRoles().stream()
                .map(Role::getName)
                .collect(Collectors.toList());
        dto.setRoles(roleNames);
        
        // Compute effective permissions (union across all roles)
        Set<String> permissionCodes = user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(com.anucode.dispensary.entities.Permission::getCode)
                .collect(Collectors.toSet());
        dto.setPermissions(permissionCodes.stream().sorted().collect(Collectors.toList()));

        dto.setIsActive(!Boolean.FALSE.equals(user.getIsActive()));
        dto.setMustChangePassword(Boolean.TRUE.equals(user.getMustResetPassword()));
        dto.setTemporaryPassword(null); // only the create response carries it
        
        return dto;
    }
}

