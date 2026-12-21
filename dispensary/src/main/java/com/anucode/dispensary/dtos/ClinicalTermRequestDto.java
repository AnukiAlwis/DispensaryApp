package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.ClinicalTerm;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ClinicalTermRequestDto {
    @NotNull(message = "Category is required")
    private ClinicalTerm.Category category;

    @NotBlank(message = "Word is required")
    @Size(max = 255, message = "Word must be at most 255 characters")
    private String term;
}
