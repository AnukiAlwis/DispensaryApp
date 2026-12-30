package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.PatientSummaryEdit;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.repos.PatientSummaryEditRepository;
import com.anucode.dispensary.repos.VisitRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientDtoAssemblerTest {

    @Mock VisitRepository visitRepository;
    @Mock PatientSummaryEditRepository editRepository;

    PatientDtoAssembler assembler;
    UUID tenantId = UUID.randomUUID();
    Patient patient;

    @BeforeEach
    void setUp() {
        assembler = new PatientDtoAssembler(new ModelMapper(), visitRepository, editRepository);

        Tenant tenant = new Tenant();
        tenant.setId(tenantId);
        patient = new Patient();
        patient.setId(UUID.randomUUID());
        patient.setTenant(tenant);
        patient.setFirstName("Anuki");
        patient.setLastName("Alwis");
        patient.setDob(LocalDate.of(2004, 1, 1));
        patient.setSocialSummary("Teacher");
        patient.setHistorySummary("Hypertension");
        patient.setHistorySummaryVersion(4);
        User creator = new User();
        creator.setId(UUID.randomUUID());
        creator.setFullName("Dr. A");
        patient.setCreatedBy(creator);
        patient.setSummariesUpdatedBy(creator);
        patient.setSummariesUpdatedAt(LocalDateTime.of(2026, 8, 12, 10, 0));
    }

    @Test
    void aPatientWithNoStoredStatusIsNotAskedAndIsNeverShownAsNoKnownAllergies() {
        assertEquals(Patient.AllergyStatus.NOT_ASKED, PatientDtoAssembler.statusOf(patient));
        assertEquals("NOT_ASKED", assembler.toListDto(patient).getAllergyStatus());
        assertEquals("NOT_ASKED", assembler.toFullDto(patient).getAllergyStatus());
    }

    @Test
    void theListDtoKeepsAllergiesButNotTheSummariesOrStatistics() {
        patient.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        patient.setAllergies("Penicillin");

        PatientResponseDto dto = assembler.toListDto(patient);

        assertEquals("HAS_ALLERGIES", dto.getAllergyStatus());
        assertEquals("Penicillin", dto.getAllergies());
        assertNull(dto.getSocialSummary());
        assertNull(dto.getHistorySummary());
        assertNull(dto.getHistorySummaryVersion());
        assertNull(dto.getVisitsCount());
        assertNotNull(dto.getAge());
        // a list of patients must cost no extra queries
        verifyNoInteractions(visitRepository, editRepository);
    }

    @Test
    void theFullDtoAddsSummariesEditInformationAndCompletedVisitStatistics() {
        LocalDateTime lastVisit = LocalDateTime.of(2026, 8, 12, 10, 0);
        Visit last = new Visit();
        last.setVisitTime(lastVisit);
        when(visitRepository.countByTenantIdAndPatientIdAndStatus(tenantId, patient.getId(), Visit.Status.CLOSED)).thenReturn(3L);
        when(visitRepository.findFirstByTenantIdAndPatientIdAndStatusOrderByVisitTimeDesc(tenantId, patient.getId(), Visit.Status.CLOSED))
                .thenReturn(Optional.of(last));
        when(editRepository.countByTenantIdAndPatientIdAndField(tenantId, patient.getId(), PatientSummaryEdit.Field.HISTORY_SUMMARY)).thenReturn(4L);
        PatientSummaryEdit lastEdit = PatientSummaryEdit.builder().editedByName("Dr. John Doe").editedAt(LocalDateTime.of(2026, 8, 12, 11, 0)).build();
        when(editRepository.findFirstByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(tenantId, patient.getId(), PatientSummaryEdit.Field.HISTORY_SUMMARY))
                .thenReturn(Optional.of(lastEdit));

        PatientResponseDto dto = assembler.toFullDto(patient);

        assertEquals("Teacher", dto.getSocialSummary());
        assertEquals("Dr. A", dto.getSummariesUpdatedByName());
        assertEquals("Hypertension", dto.getHistorySummary());
        assertEquals(4, dto.getHistorySummaryVersion());
        assertEquals(4L, dto.getHistoryEditCount());
        assertEquals("Dr. John Doe", dto.getHistoryEditedByName());
        assertEquals(LocalDateTime.of(2026, 8, 12, 11, 0), dto.getHistoryEditedAt());
        assertEquals(3L, dto.getVisitsCount());
        assertEquals(lastVisit, dto.getLastVisitAt());
    }

    @Test
    void aFirstVisitPatientHasZeroVisitsAndNoLastVisit() {
        PatientResponseDto dto = assembler.toFullDto(patient);

        assertEquals(0L, dto.getVisitsCount());
        assertNull(dto.getLastVisitAt());
        assertEquals(0L, dto.getHistoryEditCount());
        assertNull(dto.getHistoryEditedByName());
    }

    @Test
    void aMissingHistoryVersionIsReportedAsZero() {
        patient.setHistorySummaryVersion(null);
        assertEquals(0, assembler.toFullDto(patient).getHistorySummaryVersion());
    }
}
