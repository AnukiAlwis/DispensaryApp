package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OutsidePrescriptionItemDto {
    @NotBlank
    @Size(max = 255)
    private String drug;

    @Size(max = 255)
    private String dose;

    @Size(max = 255)
    private String frequency;

    @Min(0)
    @Max(3650)
    private Integer days;

    @Size(max = 2000)
    private String notes;
}
