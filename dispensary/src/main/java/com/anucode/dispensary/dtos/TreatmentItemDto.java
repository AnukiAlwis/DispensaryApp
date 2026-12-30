package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TreatmentItemDto {
    @NotBlank
    @Size(max = 255)
    private String name;

    @Size(max = 2000)
    private String notes;

    /** Optional. Null or 0 means no charge. Never negative, at most two decimals. */
    @DecimalMin(value = "0.00", message = "Fee cannot be negative")
    @Digits(integer = 8, fraction = 2, message = "Fee must have at most 2 decimal places")
    private BigDecimal fee;
}
