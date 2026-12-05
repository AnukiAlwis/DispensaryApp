package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VisitConsultationDto {
    private UUID visitId;
    private String clinicalNotes;
    private String presentingComplaint;
    private String examinationFindings;
    private String workingDiagnosis;
    private String adviceToPatient;
    private Integer doctorDiscountPct;
    private Integer pharmacyDiscountPct;
    private Integer treatmentDiscountPct;
    private String status;
    private Long version;
    private LocalDateTime updatedAt;
}
