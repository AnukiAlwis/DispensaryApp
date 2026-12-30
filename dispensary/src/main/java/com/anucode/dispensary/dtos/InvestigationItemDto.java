package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class InvestigationItemDto {
    @NotBlank
    @Size(max = 255)
    private String test;

    @Size(max = 2000)
    private String notes;
}
