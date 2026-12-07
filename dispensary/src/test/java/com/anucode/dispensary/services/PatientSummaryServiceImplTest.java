package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.dtos.PatientSummaryEditDto;
import com.anucode.dispensary.dtos.PatientSummaryUpdateDto;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.PatientSummaryEdit;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.exception.HistorySummaryConflictException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.PatientNotFoundException;
import com.anucode.dispensary.repos.PatientRepository;
import com.anucode.dispensary.repos.PatientSummaryEditRepository;
import com.anucode.dispensary.repos.UserRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.services.serviceImpl.PatientSummaryServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientSummaryServiceImplTest {

    @Mock PatientRepository patientRepository;
    @Mock UserRepository userRepository;
    @Mock PatientSummaryEditRepository editRepository;
    @Mock VisitRepository visitRepository;

    PatientSummaryServiceImpl service;

    UUID tenantId = UUID.randomUUID();
    UUID patientId = UUID.randomUUID();
    Tenant tenant;
    Patient patient;
    User doctorA;
    User doctorB;

    @BeforeEach
    void setUp() {
        PatientDtoAssembler assembler = new PatientDtoAssembler(new ModelMapper(), visitRepository, editRepository);
        service = new PatientSummaryServiceImpl(patientRepository, userRepository, editRepository, assembler);

        tenant = new Tenant();
        tenant.setId(tenantId);

        patient = new Patient();
        patient.setId(patientId);
        patient.setTenant(tenant);
        patient.setFirstName("Anuki");
        patient.setLastName("Alwis");
        patient.setContact("0777926565");
        patient.setAddress("Colombo");

        doctorA = user("Dr. A");
        doctorB = user("Dr. B");

        lenient().when(patientRepository.findById(patientId)).thenReturn(Optional.of(patient));
        lenient().when(userRepository.findById(doctorA.getId())).thenReturn(Optional.of(doctorA));
        lenient().when(userRepository.findById(doctorB.getId())).thenReturn(Optional.of(doctorB));
    }

    private User user(String fullName) {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setFullName(fullName);
        return u;
    }

    private PatientSummaryUpdateDto update() {
        return new PatientSummaryUpdateDto();
    }

    private List<PatientSummaryEdit> savedEdits() {
        ArgumentCaptor<PatientSummaryEdit> captor = ArgumentCaptor.forClass(PatientSummaryEdit.class);
        verify(editRepository, atLeast(0)).save(captor.capture());
        return captor.getAllValues();
    }

    // ------------------------------------------------------------ partial update

    @Test
    void partialUpdateOnlyChangesTheSocialSummaryAndLeavesOtherFieldsAlone() {
        PatientSummaryUpdateDto dto = update();
        dto.setSocialSummary("Teacher, lives with family, non-smoker");

        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId, dto);

        assertEquals("Teacher, lives with family, non-smoker", result.getSocialSummary());
        assertEquals("Anuki", patient.getFirstName());
        assertEquals("0777926565", patient.getContact());
        assertEquals("Colombo", patient.getAddress());
        assertNull(patient.getHistorySummary());
        assertSame(doctorA, patient.getSummariesUpdatedBy());
        assertNotNull(patient.getSummariesUpdatedAt());
        assertEquals("Dr. A", result.getSummariesUpdatedByName());
        assertTrue(savedEdits().isEmpty(), "the social summary autosaves and is not logged");
    }

    @Test
    void anUnchangedSocialSummaryDoesNotRestampTheEditor() {
        patient.setSocialSummary("Teacher");
        patient.setSummariesUpdatedBy(doctorA);
        LocalDateTime before = LocalDateTime.now().minusDays(1);
        patient.setSummariesUpdatedAt(before);

        PatientSummaryUpdateDto dto = update();
        dto.setSocialSummary("Teacher  \r\n"); // only trailing whitespace / line-ending noise
        service.updateSummaries(tenantId, doctorB.getId(), patientId, dto);

        assertSame(doctorA, patient.getSummariesUpdatedBy());
        assertEquals(before, patient.getSummariesUpdatedAt());
    }

    // ------------------------------------------------------------ allergies

    @Test
    void anExistingPatientWithNoStoredStatusIsReportedAsNotAskedNeverAsNone() {
        assertNull(patient.getAllergyStatus());

        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId, update());

        assertEquals("NOT_ASKED", result.getAllergyStatus());
        assertNull(result.getAllergies());
    }

    @Test
    void hasAllergiesStoresTheCleanedListAndLogsTheChange() {
        PatientSummaryUpdateDto dto = update();
        dto.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        dto.setAllergies("  Penicillin \r\n\r\n   \nSulfa drugs  ");

        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId, dto);

        assertEquals("HAS_ALLERGIES", result.getAllergyStatus());
        assertEquals("Penicillin\nSulfa drugs", result.getAllergies());
        List<PatientSummaryEdit> edits = savedEdits();
        assertEquals(1, edits.size());
        assertEquals(PatientSummaryEdit.Field.ALLERGIES, edits.get(0).getField());
        assertEquals("NOT_ASKED", edits.get(0).getPreviousValue());
        assertEquals("HAS_ALLERGIES\nPenicillin\nSulfa drugs", edits.get(0).getNewValue());
        assertEquals("Dr. A", edits.get(0).getEditedByName());
    }

    @Test
    void hasAllergiesWithoutAnyAllergyIsRejectedAndNothingIsLogged() {
        PatientSummaryUpdateDto blank = update();
        blank.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        blank.setAllergies("   \n  ");
        assertThrows(InvalidRequestException.class, () -> service.updateSummaries(tenantId, doctorA.getId(), patientId, blank));

        PatientSummaryUpdateDto missing = update();
        missing.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        assertThrows(InvalidRequestException.class, () -> service.updateSummaries(tenantId, doctorA.getId(), patientId, missing));

        assertNull(patient.getAllergyStatus());
        verify(editRepository, never()).save(any());
    }

    @Test
    void movingAwayFromHasAllergiesClearsTheList() {
        patient.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        patient.setAllergies("Penicillin");

        PatientSummaryUpdateDto dto = update();
        dto.setAllergyStatus(Patient.AllergyStatus.NONE_KNOWN);
        dto.setAllergies("Penicillin"); // a list sent with another status is ignored
        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId, dto);

        assertEquals("NONE_KNOWN", result.getAllergyStatus());
        assertNull(result.getAllergies());
        assertNull(patient.getAllergies());
        List<PatientSummaryEdit> edits = savedEdits();
        assertEquals("HAS_ALLERGIES\nPenicillin", edits.get(0).getPreviousValue());
        assertEquals("NONE_KNOWN", edits.get(0).getNewValue());
    }

    @Test
    void savingTheSameAllergiesAgainLogsNothing() {
        patient.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        patient.setAllergies("Penicillin\nSulfa drugs");

        PatientSummaryUpdateDto dto = update();
        dto.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        dto.setAllergies(" Penicillin \n Sulfa drugs ");
        service.updateSummaries(tenantId, doctorA.getId(), patientId, dto);

        verify(editRepository, never()).save(any());
    }

    @Test
    void theAllergyListAloneUpdatesTheCurrentHasAllergiesList() {
        patient.setAllergyStatus(Patient.AllergyStatus.HAS_ALLERGIES);
        patient.setAllergies("Penicillin");

        PatientSummaryUpdateDto dto = update();
        dto.setAllergies("Penicillin\nLatex");
        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId, dto);

        assertEquals("Penicillin\nLatex", result.getAllergies());
        assertEquals("HAS_ALLERGIES", result.getAllergyStatus());
    }

    // ------------------------------------------------------------ History Summary

    private PatientSummaryUpdateDto history(String text, Integer version) {
        PatientSummaryUpdateDto dto = update();
        dto.setHistorySummary(text);
        dto.setHistorySummaryVersion(version);
        return dto;
    }

    @Test
    void theFirstHistorySaveCreatesAnEntryWithAnEmptyPreviousValueAndVersionOne() {
        PatientResponseDto result = service.updateSummaries(tenantId, doctorA.getId(), patientId,
                history("Diabetes mellitus (Type 2) since 2010\nCoronary bypass surgery, 2021", 0));

        assertEquals(1, result.getHistorySummaryVersion());
        assertEquals("Diabetes mellitus (Type 2) since 2010\nCoronary bypass surgery, 2021", patient.getHistorySummary());
        List<PatientSummaryEdit> edits = savedEdits();
        assertEquals(1, edits.size());
        assertEquals(PatientSummaryEdit.Field.HISTORY_SUMMARY, edits.get(0).getField());
        assertEquals("", edits.get(0).getPreviousValue());
        assertEquals("Dr. A", edits.get(0).getEditedByName());
        assertEquals(doctorA.getId(), edits.get(0).getEditedById());
    }

    @Test
    void aDifferentDoctorInTheSameTenantCanEditAndIsRecorded() {
        service.updateSummaries(tenantId, doctorA.getId(), patientId, history("Hypertension", 0));
        service.updateSummaries(tenantId, doctorB.getId(), patientId, history("Hypertension\nAsthma", 1));

        assertEquals("Hypertension\nAsthma", patient.getHistorySummary());
        assertEquals(2, patient.getHistorySummaryVersion());
        List<PatientSummaryEdit> edits = savedEdits();
        assertEquals(List.of("Dr. A", "Dr. B"), edits.stream().map(PatientSummaryEdit::getEditedByName).toList());
        assertEquals("Hypertension", edits.get(1).getPreviousValue());
        assertEquals("Hypertension\nAsthma", edits.get(1).getNewValue());
    }

    @Test
    void savingTheHistoryWithoutChangingItCreatesNoEntryAndNoVersionBump() {
        patient.setHistorySummary("Hypertension");
        patient.setHistorySummaryVersion(3);

        PatientResponseDto result = service.updateSummaries(tenantId, doctorB.getId(), patientId,
                history("Hypertension  \r\n", 3)); // only trailing whitespace differs

        assertEquals(3, result.getHistorySummaryVersion());
        verify(editRepository, never()).save(any());
    }

    @Test
    void aStaleHistoryVersionIsAConflictCarryingTheCurrentPatientAndNothingIsSaved() {
        patient.setHistorySummary("Written by Dr. A");
        patient.setHistorySummaryVersion(5);

        PatientSummaryUpdateDto dto = history("Dr. B's older edit", 4);
        dto.setAllergyStatus(Patient.AllergyStatus.NONE_KNOWN); // must not be half-applied either

        HistorySummaryConflictException ex = assertThrows(HistorySummaryConflictException.class,
                () -> service.updateSummaries(tenantId, doctorB.getId(), patientId, dto));

        assertEquals("Written by Dr. A", ex.getCurrentPatient().getHistorySummary());
        assertEquals(5, ex.getCurrentPatient().getHistorySummaryVersion());
        assertEquals("Written by Dr. A", patient.getHistorySummary());
        assertNull(patient.getAllergyStatus());
        verify(editRepository, never()).save(any());
        verify(patientRepository, never()).save(any());
    }

    @Test
    void theHistoryVersionIsRequiredWhenSavingTheHistory() {
        assertThrows(InvalidRequestException.class,
                () -> service.updateSummaries(tenantId, doctorA.getId(), patientId, history("text", null)));
        verify(editRepository, never()).save(any());
    }

    @Test
    void clearingTheHistoryIsARealChangeAndIsLogged() {
        patient.setHistorySummary("Hypertension");
        patient.setHistorySummaryVersion(1);

        service.updateSummaries(tenantId, doctorA.getId(), patientId, history("", 1));

        assertNull(patient.getHistorySummary());
        assertEquals(2, patient.getHistorySummaryVersion());
        assertEquals("", savedEdits().get(0).getNewValue());
    }

    @Test
    void theEditorNameIsASnapshotSoALaterRenameDoesNotRewriteHistory() {
        service.updateSummaries(tenantId, doctorA.getId(), patientId, history("Hypertension", 0));
        doctorA.setFullName("Dr. Renamed");

        assertEquals("Dr. A", savedEdits().get(0).getEditedByName());
    }

    // ------------------------------------------------------------ tenant isolation

    @Test
    void anotherTenantSeesThePatientAsNotFoundForEveryOperation() {
        UUID other = UUID.randomUUID();

        assertThrows(PatientNotFoundException.class, () -> service.updateSummaries(other, doctorA.getId(), patientId, update()));
        assertThrows(PatientNotFoundException.class, () -> service.getHistoryEdits(other, patientId, 0, 20));
        verify(editRepository, never()).save(any());
    }

    // ------------------------------------------------------------ edit log

    @Test
    void historyEditsAreReturnedNewestFirstWithSnapshotsAndPagingIsBounded() {
        PatientSummaryEdit edit = PatientSummaryEdit.builder()
                .id(UUID.randomUUID()).field(PatientSummaryEdit.Field.HISTORY_SUMMARY)
                .previousValue("a").newValue("a\nb").editedByName("Dr. B").editedAt(LocalDateTime.now()).build();
        when(editRepository.findByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(
                eq(tenantId), eq(patientId), eq(PatientSummaryEdit.Field.HISTORY_SUMMARY), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(edit)));

        PatientSummaryEditDto.PageDto page = service.getHistoryEdits(tenantId, patientId, -3, 5000);

        assertEquals(1, page.getItems().size());
        assertEquals("Dr. B", page.getItems().get(0).getEditedByName());
        assertEquals("a", page.getItems().get(0).getPreviousValue());
        assertEquals("a\nb", page.getItems().get(0).getNewValue());
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(editRepository).findByTenantIdAndPatientIdAndFieldOrderByEditedAtDesc(any(), any(), any(), pageable.capture());
        assertEquals(0, pageable.getValue().getPageNumber());   // negative page clamped
        assertEquals(100, pageable.getValue().getPageSize());   // size capped
    }

    @Test
    void thereIsNoOperationThatChangesOrDeletesAnEditEntry() {
        // the log is insert-only: the repository and the service expose no update or delete for it
        assertTrue(java.util.Arrays.stream(PatientSummaryService.class.getMethods())
                .noneMatch(m -> m.getName().toLowerCase().contains("delete") || m.getName().toLowerCase().contains("removeedit")));
        assertTrue(java.util.Arrays.stream(PatientSummaryEditRepository.class.getDeclaredMethods())
                .noneMatch(m -> m.getName().startsWith("delete")));
    }
}
