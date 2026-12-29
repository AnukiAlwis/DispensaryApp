package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.DisplayPosition;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserDto {

    private UUID id;
    private String username;
    private String fullName;
    private List<String> roles;
    private List<String> permissions;
    private DisplayPosition displayPosition;

    /** True: the user must choose a new password before using the app (restricted token). */
    private boolean mustChangePassword;
    /** Who last reset the password and when; set only while a change is required after an admin reset. */
    private String passwordResetBy;
    private LocalDateTime passwordResetAt;
}
