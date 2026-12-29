package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChangePasswordRequest {

    @NotBlank(message = "Current password is required")
    private String currentPassword;

    /** Checked against PasswordPolicy in the service, so every broken rule is listed at once. */
    @NotBlank(message = "New password is required")
    private String newPassword;
}
