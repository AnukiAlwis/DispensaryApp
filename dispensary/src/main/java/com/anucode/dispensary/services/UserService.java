package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.UserRequestDto;
import com.anucode.dispensary.dtos.UserResponseDto;

import java.util.List;
import java.util.UUID;

public interface UserService {

    UserResponseDto createUser(UUID tenantId, UserRequestDto requestDto);

    UserResponseDto getUserById(UUID tenantId, UUID userId);

    UserResponseDto updateUser(UUID tenantId, UUID userId, UserRequestDto requestDto);

    List<UserResponseDto> getAllUsers(UUID tenantId, List<String> roles);

    void assignRole(UUID tenantId, UUID userId, UUID roleId);

    void unassignRole(UUID tenantId, UUID userId, UUID roleId);

    /** New temporary password, forced change, sessions revoked, reset recorded. Another clinic's user: not found. */
    com.anucode.dispensary.dtos.TemporaryPasswordResponse resetPassword(UUID tenantId, UUID userId, UUID resetById);

    /** Activate or deactivate; deactivating revokes sessions and is refused for the acting user's own account. */
    UserResponseDto setActive(UUID tenantId, UUID userId, boolean active, UUID actingUserId);
}

