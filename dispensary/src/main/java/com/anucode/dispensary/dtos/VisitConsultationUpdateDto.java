package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * Partial update: only non-null fields are applied. {@code version} is the
 * client's last known version and is always required.
 */
@Data
public class VisitConsultationUpdateDto {
    private String clinicalNotes;
    private String presentingComplaint;
    private String examinationFindings;
    private String workingDiagnosis;
    private String adviceToPatient;

    @Min(0) @Max(100)
    private Integer doctorDiscountPct;

    @Min(0) @Max(100)
    private Integer pharmacyDiscountPct;

    @Min(0) @Max(100)
    private Integer treatmentDiscountPct;

    @NotNull
    private Long version;
}
