package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Returned once by an admin password reset; the password is never stored in plain text. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TemporaryPasswordResponse {
    private String temporaryPassword;
}
