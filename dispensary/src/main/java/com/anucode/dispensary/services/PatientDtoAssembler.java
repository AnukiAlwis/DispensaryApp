package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.PatientSummaryEdit;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.repos.PatientSummaryEditRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.utilities.PatientAgeCalculator;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Builds patient responses in one place.
 *
 * <ul>
 *   <li>{@link #toListDto}: for lists and search. Carries the allergy status and list (the patient form
 *       needs them) but none of the heavy summaries or visit statistics, so a list of many patients
 *       costs no extra queries.</li>
 *   <li>{@link #toFullDto}: for a single patient. Adds the summaries, the History Summary edit
 *       information and the visit statistics.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
public class PatientDtoAssembler {

    private final ModelMapper modelMapper;
    private final VisitRepository visitRepository;
    private final PatientSummaryEditRepository editRepository;

    /** A patient created before allergy tracking has no status stored: that means "not yet asked". */
    public static Patient.AllergyStatus statusOf(Patient patient) {
        return patient.getAllergyStatus() == null ? Patient.AllergyStatus.NOT_ASKED : patient.getAllergyStatus();
    }

    public PatientResponseDto toListDto(Patient patient) {
        PatientResponseDto dto = modelMapper.map(patient, PatientResponseDto.class);
        dto.setAge(PatientAgeCalculator.calculateAge(patient.getDob()));
        dto.setAllergyStatus(statusOf(patient).name());
        dto.setAllergies(patient.getAllergies());
        // keep list payloads small and the summaries private to the single-patient view
        dto.setSocialSummary(null);
        dto.setHistorySummary(null);
        dto.setHistorySummaryVersion(null);
        dto.setSummariesUpdatedByName(null);
        return dto;
    }

    public PatientResponseDto toFullDto(Patient patient) {
        PatientResponseDto dto = toListDto(patient);
        UUID tenantId = patient.getTenant().getId();
        UUID patientId = patient.getId();

        dto.setSocialSummary(patient.getSocialSummary());
        dto.setSummariesUpdatedAt(patient.getSummariesUpdatedAt());
        dto.setSummariesUpdatedByName(patient.getSummariesUpdatedBy() == null ? null : patient.getSummariesUpdatedBy().getFullName());

        dto.setHistorySummary(patient.getHistorySummary());
        dto.setHistorySummaryVersion(patient.getHistorySummaryVersion() == null ? 0 : patient.getHistorySummaryVersion());
        dto.setHistoryEditCount(editRepository.countByTenantIdAndPatientIdAndField(
                tenantId, patientId, PatientSummaryEdit.Field.HISTORY_SUMMARY));
        editRepository.findFirstByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(
                        tenantId, patientId, PatientSummaryEdit.Field.HISTORY_SUMMARY)
                .ifPresent(last -> {
                    dto.setHistoryEditedByName(last.getEditedByName());
                    dto.setHistoryEditedAt(last.getEditedAt());
                });

        // Visit statistics use the same set as the visit history: completed (closed) visits only.
        dto.setVisitsCount(visitRepository.countByTenantIdAndPatientIdAndStatus(tenantId, patientId, Visit.Status.CLOSED));
        visitRepository.findFirstByTenantIdAndPatientIdAndStatusOrderByVisitTimeDesc(tenantId, patientId, Visit.Status.CLOSED)
                .ifPresent(last -> dto.setLastVisitAt(last.getVisitTime()));
        return dto;
    }
}
