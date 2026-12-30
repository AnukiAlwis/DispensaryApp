package com.anucode.dispensary.dtos;

import lombok.Builder;
import lombok.Data;

import java.util.List;

/**
 * Clinical content of a visit for the visit history. Treatments carry NO fees here: history is
 * clinical, billing amounts are not part of it.
 */
@Data
@Builder
public class VisitClinicalDetailDto {
    private String presentingComplaint;
    private String examinationFindings;
    private String workingDiagnosis;
    private String adviceToPatient;
    private List<InvestigationItemDto> investigations;
    private List<TreatmentSummaryDto> treatments;
    private List<OutsidePrescriptionItemDto> outsidePrescription;

    @Data
    @Builder
    public static class TreatmentSummaryDto {
        private String name;
        private String notes;
    }
}
