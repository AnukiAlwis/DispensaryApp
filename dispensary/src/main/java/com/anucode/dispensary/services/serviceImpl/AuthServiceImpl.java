package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.AuthResponse;
import com.anucode.dispensary.dtos.ChangePasswordRequest;
import com.anucode.dispensary.dtos.LoginRequest;
import com.anucode.dispensary.dtos.RefreshRequest;
import com.anucode.dispensary.dtos.UserDto;
import com.anucode.dispensary.entities.PasswordResetAudit;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.exception.AuthenticationFailedException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.UserNotFoundException;
import com.anucode.dispensary.repos.PasswordResetAuditRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.security.PasswordPolicy;
import com.anucode.dispensary.services.AuthService;
import com.anucode.dispensary.services.JwtTokenService;
import com.anucode.dispensary.services.RefreshSessionService;
import com.anucode.dispensary.services.TenantService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    /** Same message for a wrong username and a wrong password, so a caller can't find out which usernames exist. */
    static final String INVALID_CREDENTIALS = "Invalid username or password";
    static final String ACCOUNT_DISABLED = "User account is disabled";

    private final TenantService tenantService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenService jwtTokenService;
    private final RefreshSessionService refreshSessionService;
    private final PasswordResetAuditRepository passwordResetAuditRepository;

    @Override
    public AuthResponse login(LoginRequest request) {
        Tenant tenant = tenantService.findByCode(request.getTenantCode())
                .orElseThrow(() -> new AuthenticationFailedException("Invalid tenant code"));

        User user = userRepository.findByUsernameAndTenant(request.getUsername(), tenant)
                .orElseThrow(() -> new AuthenticationFailedException(INVALID_CREDENTIALS));

        // Password first, so "disabled" is only told to someone who knows the password.
        // A user created before temporary passwords existed has no hash and can't log in.
        if (user.getPasswordHash() == null || !passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new AuthenticationFailedException(INVALID_CREDENTIALS);
        }
        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new AuthenticationFailedException(ACCOUNT_DISABLED);
        }

        String refreshToken = jwtTokenService.generateRefreshToken();
        refreshSessionService.create(user, refreshToken, extractDeviceId());
        return buildResponse(user, tenant.getId(), refreshToken);
    }

    @Override
    public AuthResponse refresh(RefreshRequest request) {
        var result = refreshSessionService.validateAndRotate(request.getRefreshToken(), extractDeviceId());

        User user = result.getSession().getUser();
        Tenant tenant = result.getSession().getTenant();
        if (Boolean.FALSE.equals(user.getIsActive())) {
            refreshSessionService.revokeByUserId(user.getId());
            throw new AuthenticationFailedException(ACCOUNT_DISABLED);
        }

        // Same rule as login: a refresh can't escape the "change your password first" restriction
        return buildResponse(user, tenant.getId(), result.getToken());
    }

    @Override
    public void logout(String refreshToken) {
        refreshSessionService.revokeByTokenHash(refreshToken);
    }

    @Override
    @Transactional
    public AuthResponse changePassword(UUID userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException("User not found"));

        if (user.getPasswordHash() == null || !passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new InvalidRequestException("Current password is incorrect");
        }
        List<String> broken = PasswordPolicy.validate(request.getNewPassword(), user.getUsername());
        if (!broken.isEmpty()) {
            throw new InvalidRequestException("The new password needs: " + String.join(", ", broken));
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new InvalidRequestException("The new password must be different from the current one");
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        user.setMustResetPassword(false);
        user.setUpdatedAt(LocalDateTime.now());
        userRepository.save(user);

        // Sign out every other session (other tabs, other devices), then start a fresh one for this screen
        refreshSessionService.revokeByUserId(user.getId());
        String refreshToken = jwtTokenService.generateRefreshToken();
        refreshSessionService.create(user, refreshToken, extractDeviceId());
        return buildResponse(user, user.getTenant().getId(), refreshToken);
    }

    /**
     * A user who must change their password gets a restricted token: no permissions and the pwdChange claim,
     * which JwtAuthenticationFilter refuses everywhere except change-password, me and logout.
     */
    private AuthResponse buildResponse(User user, UUID tenantId, String refreshToken) {
        boolean mustChange = Boolean.TRUE.equals(user.getMustResetPassword());
        List<String> permissions = mustChange ? List.of() : computeEffectivePermissions(user);
        String accessToken = jwtTokenService.generateAccessToken(user, tenantId, permissions, mustChange);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .user(buildUserDto(user, permissions, mustChange))
                .build();
    }

    private String extractDeviceId() {
        // In a real implementation, extract from User-Agent header or similar
        return "web-client";
    }

    private List<String> computeEffectivePermissions(User user) {
        // Union of permissions across all assigned roles
        return user.getRoles().stream()
                .flatMap(role -> role.getPermissions().stream())
                .map(com.anucode.dispensary.entities.Permission::getCode)
                .distinct()
                .collect(Collectors.toList());
    }

    private UserDto buildUserDto(User user, List<String> permissions, boolean mustChange) {
        List<String> roleNames = user.getRoles().stream()
                .map(com.anucode.dispensary.entities.Role::getName)
                .collect(Collectors.toList());

        UserDto dto = UserDto.builder()
                .id(user.getId())
                .username(user.getUsername())
                .fullName(user.getFullName())
                .roles(roleNames)
                .permissions(permissions)
                .displayPosition(user.getDisplayPosition())
                .mustChangePassword(mustChange)
                .build();

        if (mustChange) {
            // Tell the user who reset it; a new user (never reset) gets "choose your own password" instead
            passwordResetAuditRepository.findFirstByUserIdOrderByResetAtDesc(user.getId())
                    .ifPresent((PasswordResetAudit audit) -> {
                        dto.setPasswordResetBy(audit.getResetByName());
                        dto.setPasswordResetAt(audit.getResetAt());
                    });
        }
        return dto;
    }
}
