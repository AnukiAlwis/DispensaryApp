package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.VisitClinicalDetailDto;
import com.anucode.dispensary.dtos.VisitHistoryItemDto;
import com.anucode.dispensary.entities.Medicine;
import com.anucode.dispensary.entities.Patient;
import com.anucode.dispensary.entities.Prescription;
import com.anucode.dispensary.entities.PrescriptionItem;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitNote;
import com.anucode.dispensary.exception.PatientNotFoundException;
import com.anucode.dispensary.repos.PatientRepository;
import com.anucode.dispensary.repos.PrescriptionItemRepository;
import com.anucode.dispensary.repos.PrescriptionRepository;
import com.anucode.dispensary.repos.VisitNoteRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.services.serviceImpl.PatientVisitHistoryServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientVisitHistoryServiceImplTest {

    @Mock PatientRepository patientRepository;
    @Mock VisitRepository visitRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @Mock PrescriptionItemRepository prescriptionItemRepository;
    @Mock VisitNoteRepository visitNoteRepository;
    @Mock VisitClinicalSectionService clinicalSectionService;

    PatientVisitHistoryServiceImpl service;

    UUID tenantId = UUID.randomUUID();
    UUID patientId = UUID.randomUUID();
    Tenant tenant;

    @BeforeEach
    void setUp() {
        service = new PatientVisitHistoryServiceImpl(patientRepository, visitRepository, prescriptionRepository,
                prescriptionItemRepository, visitNoteRepository, clinicalSectionService);

        tenant = new Tenant();
        tenant.setId(tenantId);
        Patient patient = new Patient();
        patient.setId(patientId);
        patient.setTenant(tenant);
        lenient().when(patientRepository.findById(patientId)).thenReturn(Optional.of(patient));
    }

    private Visit visit(String doctorName, LocalDateTime at) {
        User doctor = new User();
        doctor.setId(UUID.randomUUID());
        doctor.setFullName(doctorName);
        Visit v = new Visit();
        v.setId(UUID.randomUUID());
        v.setTenant(tenant);
        v.setDoctor(doctor);
        v.setVisitTime(at);
        v.setStatus(Visit.Status.CLOSED);
        return v;
    }

    private void givenPage(List<Visit> visits) {
        when(visitRepository.findByTenantIdAndPatientIdAndStatus(eq(tenantId), eq(patientId), eq(Visit.Status.CLOSED), any(Pageable.class)))
                .thenReturn(new PageImpl<>(visits));
    }

    private void givenDetail(Visit v, String diagnosis) {
        when(clinicalSectionService.getClinicalDetail(tenantId, v.getId()))
                .thenReturn(VisitClinicalDetailDto.builder().workingDiagnosis(diagnosis)
                        .investigations(List.of()).treatments(List.of()).outsidePrescription(List.of()).build());
    }

    @Test
    void onlyCompletedVisitsAreRequestedNewestFirst() {
        givenPage(List.of());

        service.getVisitHistory(tenantId, patientId, 0, 20);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        // in-progress (OPEN) and cancelled visits are excluded by asking for CLOSED only
        verify(visitRepository).findByTenantIdAndPatientIdAndStatus(eq(tenantId), eq(patientId), eq(Visit.Status.CLOSED), pageable.capture());
        Sort.Order order = pageable.getValue().getSort().getOrderFor("visitTime");
        assertNotNull(order);
        assertEquals(Sort.Direction.DESC, order.getDirection());
        verify(visitRepository, never()).findByTenantIdAndPatientIdOrderByVisitTimeDesc(any(), any());
    }

    @Test
    void anEmptyHistoryReturnsNoItemsWithoutFailing() {
        givenPage(List.of());

        VisitHistoryItemDto.PageDto page = service.getVisitHistory(tenantId, patientId, 0, 20);

        assertTrue(page.getItems().isEmpty());
        assertEquals(0, page.getTotal());
    }

    @Test
    void visitsFromDifferentDoctorsAreAllIncludedEachWithItsOwnDoctor() {
        Visit newer = visit("Dr. John Doe", LocalDateTime.of(2026, 8, 12, 10, 0));
        Visit older = visit("Dr. Jane Perera", LocalDateTime.of(2026, 3, 3, 9, 30));
        givenPage(List.of(newer, older));
        givenDetail(newer, "Acute gastritis");
        givenDetail(older, null);
        when(prescriptionRepository.findByVisitId(any())).thenReturn(Optional.empty());

        VisitHistoryItemDto.PageDto page = service.getVisitHistory(tenantId, patientId, 0, 20);

        assertEquals(List.of("Dr. John Doe", "Dr. Jane Perera"), page.getItems().stream().map(VisitHistoryItemDto::getDoctorName).toList());
        assertEquals("Acute gastritis", page.getItems().get(0).getWorkingDiagnosis());
        assertNull(page.getItems().get(1).getWorkingDiagnosis()); // a missing diagnosis shows the doctor only
        assertEquals(newer.getVisitTime(), page.getItems().get(0).getVisitTime());
    }

    @Test
    void eachItemCarriesThePrescriptionLinesAndTheNotes() {
        Visit v = visit("Dr. John Doe", LocalDateTime.now());
        givenPage(List.of(v));
        givenDetail(v, "Flu");

        Medicine med = new Medicine();
        med.setName("Panadol");
        med.setStrength("500");
        PrescriptionItem item = new PrescriptionItem();
        item.setMedicine(med);
        item.setDosage("1 tablet");
        item.setFrequency("After meals");
        item.setDurationDays(5);
        Prescription rx = new Prescription();
        rx.setId(UUID.randomUUID());
        when(prescriptionRepository.findByVisitId(v.getId())).thenReturn(Optional.of(rx));
        when(prescriptionItemRepository.findByPrescriptionId(rx.getId())).thenReturn(List.of(item));

        VisitNote note = new VisitNote();
        note.setNote("Review in 2 weeks");
        VisitNote blank = new VisitNote();
        blank.setNote("   ");
        when(visitNoteRepository.findByVisitIdOrderByRecordedAtAsc(v.getId())).thenReturn(List.of(note, blank));

        VisitHistoryItemDto dto = service.getVisitHistory(tenantId, patientId, 0, 20).getItems().get(0);

        assertEquals(1, dto.getPrescription().size());
        assertEquals("Panadol 500", dto.getPrescription().get(0).getDrug());
        assertEquals("1 tablet", dto.getPrescription().get(0).getDose());
        assertEquals("After meals", dto.getPrescription().get(0).getFrequency());
        assertEquals(5, dto.getPrescription().get(0).getDays());
        assertEquals(List.of("Review in 2 weeks"), dto.getNotes()); // blank notes are dropped
    }

    @Test
    void aVisitWithoutAPrescriptionHasAnEmptyPrescriptionList() {
        Visit v = visit("Dr. John Doe", LocalDateTime.now());
        givenPage(List.of(v));
        givenDetail(v, "Flu");
        when(prescriptionRepository.findByVisitId(v.getId())).thenReturn(Optional.empty());

        assertTrue(service.getVisitHistory(tenantId, patientId, 0, 20).getItems().get(0).getPrescription().isEmpty());
    }

    @Test
    void thePageSizeIsBoundedAndTheTotalIsReported() {
        Page<Visit> page = new PageImpl<>(List.of(), org.springframework.data.domain.PageRequest.of(0, 100), 250);
        when(visitRepository.findByTenantIdAndPatientIdAndStatus(any(), any(), any(), any(Pageable.class))).thenReturn(page);

        VisitHistoryItemDto.PageDto result = service.getVisitHistory(tenantId, patientId, -1, 9999);

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(visitRepository).findByTenantIdAndPatientIdAndStatus(any(), any(), any(), pageable.capture());
        assertEquals(0, pageable.getValue().getPageNumber());
        assertEquals(100, pageable.getValue().getPageSize());
        assertEquals(250, result.getTotal());
    }

    @Test
    void anotherTenantSeesThePatientAsNotFound() {
        assertThrows(PatientNotFoundException.class, () -> service.getVisitHistory(UUID.randomUUID(), patientId, 0, 20));
        verifyNoInteractions(visitRepository);
    }

    @Test
    void historyCarriesNoFeesOrAmounts() {
        // the item type has no monetary property at all
        assertFalse(java.util.Arrays.stream(VisitHistoryItemDto.class.getDeclaredFields())
                .anyMatch(f -> f.getName().toLowerCase().matches(".*(fee|price|amount|total|cost|discount).*")));
        assertFalse(java.util.Arrays.stream(VisitHistoryItemDto.PrescriptionLine.class.getDeclaredFields())
                .anyMatch(f -> f.getName().toLowerCase().matches(".*(fee|price|amount|total|cost|discount).*")));
    }
}
