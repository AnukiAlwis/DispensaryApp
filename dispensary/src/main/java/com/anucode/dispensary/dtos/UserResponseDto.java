package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.DisplayPosition;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserResponseDto {

    private UUID id;
    private String username;
    private String fullName;
    private String email;
    private String phone;
    private List<String> roles;
    private List<String> permissions;
    private DisplayPosition displayPosition;
    private BigDecimal doctorCharge;
    private UUID tenantId;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Boolean isActive;
    private Boolean mustChangePassword;

    /** Only in the create response: shown once to the admin, never stored in plain text. */
    @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL)
    private String temporaryPassword;
}

