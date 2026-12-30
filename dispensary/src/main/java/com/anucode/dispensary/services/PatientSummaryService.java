package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.dtos.PatientSummaryEditDto;
import com.anucode.dispensary.dtos.PatientSummaryUpdateDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.User;

import java.util.UUID;

public interface PatientSummaryService {

    /**
     * Partial update of allergies, Social Summary and History Summary. Anyone with the right
     * permission in the patient's tenant may do it. A History Summary or allergy change is recorded
     * in the edit log only when the value really changed; a stale History Summary version is a conflict.
     */
    PatientResponseDto updateSummaries(UUID tenantId, UUID currentUserId, UUID patientId, PatientSummaryUpdateDto request);

    /**
     * The single place the allergy rules live (used by the patient form and the consultation card):
     * HAS_ALLERGIES needs at least one allergy, the other states clear the list, and a real change is logged.
     * Modifies the patient but does not save it.
     */
    void applyAllergyChange(Patient patient, Patient.AllergyStatus requestedStatus, String requestedAllergies, User editor);

    /** The History Summary edit log, newest first. */
    PatientSummaryEditDto.PageDto getHistoryEdits(UUID tenantId, UUID patientId, int page, int size);
}
