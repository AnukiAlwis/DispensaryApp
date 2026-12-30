package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.ClinicalTerm;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

/** Several words pasted one per line; invalid and duplicate lines are skipped, not rejected. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ClinicalTermBulkRequestDto {
    @NotNull(message = "Category is required")
    private ClinicalTerm.Category category;

    @NotNull(message = "Words are required")
    @Size(max = 2000, message = "At most 2000 lines can be added at once")
    private List<String> terms;
}
