package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.Patient;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Partial update of a patient's allergies and summaries. Only the properties that are present are
 * applied, so the consultation screen never has to send (and risk overwriting) the whole patient.
 */
@Data
public class PatientSummaryUpdateDto {

    /** With HAS_ALLERGIES an allergy list is required; the other two states clear the list. */
    private Patient.AllergyStatus allergyStatus;

    /** One allergy per line. */
    @Size(max = 4000)
    private String allergies;

    @Size(max = 8000)
    private String socialSummary;

    @Size(max = 20000)
    private String historySummary;

    /** The History Summary version the client loaded; required whenever historySummary is sent. */
    private Integer historySummaryVersion;
}
