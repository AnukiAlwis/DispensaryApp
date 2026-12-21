package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ClinicalTermUpdateDto {
    @NotBlank(message = "Word is required")
    @Size(max = 255, message = "Word must be at most 255 characters")
    private String term;
}
