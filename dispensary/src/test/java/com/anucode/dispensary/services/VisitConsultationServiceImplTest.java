package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.BillResponseDto;
import com.anucode.dispensary.dtos.VisitConsultationDto;
import com.anucode.dispensary.dtos.VisitConsultationUpdateDto;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.exception.ConsultationVersionConflictException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.VisitNotFoundException;
import com.anucode.dispensary.repos.*;
import com.anucode.dispensary.services.serviceImpl.VisitConsultationServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VisitConsultationServiceImplTest {

    @Mock VisitConsultationRepository consultationRepository;
    @Mock VisitRepository visitRepository;
    @Mock UserRepository userRepository;
    @Mock VisitNoteRepository visitNoteRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @Mock BillService billService;
    @Mock QueueEntryRepository queueEntryRepository;

    VisitConsultationServiceImpl service;

    UUID tenantId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    UUID visitId = UUID.randomUUID();
    Tenant tenant;
    User user;
    Visit visit;

    @BeforeEach
    void setUp() {
        service = new VisitConsultationServiceImpl(consultationRepository, visitRepository, userRepository,
                visitNoteRepository, prescriptionRepository, billService, queueEntryRepository);

        tenant = new Tenant();
        tenant.setId(tenantId);
        user = new User();
        user.setId(userId);
        visit = new Visit();
        visit.setId(visitId);
        visit.setTenant(tenant);
        visit.setStatus(Visit.Status.OPEN);

        lenient().when(visitRepository.findById(visitId)).thenReturn(Optional.of(visit));
        lenient().when(userRepository.findById(userId)).thenReturn(Optional.of(user));
        lenient().when(consultationRepository.saveAndFlush(any(VisitConsultation.class)))
                .thenAnswer(inv -> inv.getArgument(0));
    }

    private VisitConsultation existingDraft(long version) {
        return VisitConsultation.builder()
                .id(UUID.randomUUID())
                .tenant(tenant)
                .visit(visit)
                .clinicalNotes("patient reports sore throat")
                .presentingComplaint("cough")
                .workingDiagnosis("flu")
                .status(VisitConsultation.Status.ACTIVE)
                .version(version - 1) // entity row version; the client-facing version is row version + 1
                .build();
    }

    private VisitConsultationUpdateDto update(long version) {
        VisitConsultationUpdateDto dto = new VisitConsultationUpdateDto();
        dto.setVersion(version);
        return dto;
    }

    @Test
    void getReturnsEmptyDraftWhenNoneSaved() {
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.empty());

        VisitConsultationDto dto = service.get(tenantId, visitId);

        assertEquals(0L, dto.getVersion());
        assertEquals("ACTIVE", dto.getStatus());
        assertEquals(visitId, dto.getVisitId());
        assertNull(dto.getWorkingDiagnosis());
    }

    @Test
    void partialUpdateOnlyChangesProvidedFields() {
        VisitConsultation draft = existingDraft(3L);
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.of(draft));

        VisitConsultationUpdateDto dto = update(3L);
        dto.setWorkingDiagnosis("acute pharyngitis");

        VisitConsultationDto result = service.update(tenantId, userId, visitId, dto);

        assertEquals("acute pharyngitis", result.getWorkingDiagnosis());
        assertEquals("cough", result.getPresentingComplaint()); // untouched
        assertSame(user, draft.getUpdatedBy());
    }

    @Test
    void firstUpdateCreatesDraftFromVersionZero() {
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.empty());

        VisitConsultationUpdateDto dto = update(0L);
        dto.setAdviceToPatient("rest");
        service.update(tenantId, userId, visitId, dto);

        ArgumentCaptor<VisitConsultation> captor = ArgumentCaptor.forClass(VisitConsultation.class);
        verify(consultationRepository).saveAndFlush(captor.capture());
        assertEquals("rest", captor.getValue().getAdviceToPatient());
        assertEquals(VisitConsultation.Status.ACTIVE, captor.getValue().getStatus());
        assertSame(visit, captor.getValue().getVisit());
    }

    @Test
    void staleVersionThrowsConflictCarryingCurrentDraft() {
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId))
                .thenReturn(Optional.of(existingDraft(5L)));

        ConsultationVersionConflictException ex = assertThrows(ConsultationVersionConflictException.class,
                () -> service.update(tenantId, userId, visitId, update(4L)));

        assertEquals(5L, ex.getCurrentDraft().getVersion());
        assertEquals("flu", ex.getCurrentDraft().getWorkingDiagnosis());
        verify(consultationRepository, never()).saveAndFlush(any());
    }

    @Test
    void nonZeroVersionWithNoSavedDraftIsAConflict() {
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.empty());

        assertThrows(ConsultationVersionConflictException.class,
                () -> service.update(tenantId, userId, visitId, update(2L)));
    }

    @Test
    void updateRejectedForClosedAndCancelledVisits() {
        for (Visit.Status status : new Visit.Status[]{Visit.Status.CLOSED, Visit.Status.CANCELLED}) {
            visit.setStatus(status);
            assertThrows(InvalidRequestException.class,
                    () -> service.update(tenantId, userId, visitId, update(0L)));
        }
        verify(consultationRepository, never()).saveAndFlush(any());
    }

    @Test
    void updateRejectedForAbandonedDraft() {
        VisitConsultation draft = existingDraft(1L);
        draft.setStatus(VisitConsultation.Status.ABANDONED);
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.of(draft));

        assertThrows(InvalidRequestException.class,
                () -> service.update(tenantId, userId, visitId, update(1L)));
        assertEquals("flu", draft.getWorkingDiagnosis());
    }

    @Test
    void otherTenantSeesNotFound() {
        UUID otherTenant = UUID.randomUUID();

        assertThrows(VisitNotFoundException.class, () -> service.get(otherTenant, visitId));
        assertThrows(VisitNotFoundException.class,
                () -> service.update(otherTenant, userId, visitId, update(0L)));
        verifyNoInteractions(consultationRepository);
    }

    @Test
    void markAbandonedKeepsDataAndRecordsTimestamp() {
        VisitConsultation draft = existingDraft(2L);
        when(consultationRepository.findByVisitId(visitId)).thenReturn(Optional.of(draft));

        service.markAbandoned(visitId);

        assertEquals(VisitConsultation.Status.ABANDONED, draft.getStatus());
        assertNotNull(draft.getAbandonedAt());
        assertEquals("flu", draft.getWorkingDiagnosis());
        verify(consultationRepository).save(draft);
        verify(consultationRepository, never()).delete(any());
    }

    @Test
    void markAbandonedIsNoOpWithoutDraftOrWhenAlreadyCompleted() {
        when(consultationRepository.findByVisitId(visitId)).thenReturn(Optional.empty());
        service.markAbandoned(visitId);

        VisitConsultation completed = existingDraft(1L);
        completed.setStatus(VisitConsultation.Status.COMPLETED);
        when(consultationRepository.findByVisitId(visitId)).thenReturn(Optional.of(completed));
        service.markAbandoned(visitId);

        assertEquals(VisitConsultation.Status.COMPLETED, completed.getStatus());
        verify(consultationRepository, never()).save(any());
    }

    @Test
    void purgeUsesRetentionCutoffAndOnlyTargetsAbandonedDrafts() {
        when(consultationRepository.deleteByStatusAndAbandonedAtBefore(any(), any())).thenReturn(2);

        int removed = service.purgeAbandonedOlderThanDays(90);

        assertEquals(2, removed);
        ArgumentCaptor<LocalDateTime> cutoff = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(consultationRepository).deleteByStatusAndAbandonedAtBefore(
                eq(VisitConsultation.Status.ABANDONED), cutoff.capture());
        LocalDateTime expected = LocalDateTime.now().minusDays(90);
        assertTrue(cutoff.getValue().isAfter(expected.minusMinutes(1)) && cutoff.getValue().isBefore(expected.plusMinutes(1)));
    }

    @Test
    void completeWritesSummaryNoteAppliesDiscountsAndClosesVisit() {
        VisitConsultation draft = existingDraft(2L);
        draft.setDoctorDiscountPct(10);
        draft.setPharmacyDiscountPct(5);
        draft.setTreatmentDiscountPct(15);
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.of(draft));

        Prescription prescription = new Prescription();
        prescription.setId(UUID.randomUUID());
        when(prescriptionRepository.findByVisitId(visitId)).thenReturn(Optional.of(prescription));
        BillResponseDto bill = currentBill();
        when(billService.getBillByPrescriptionId(tenantId, prescription.getId())).thenReturn(bill);

        VisitConsultationDto result = service.complete(tenantId, userId, visitId);

        assertEquals("COMPLETED", result.getStatus());
        assertEquals(Visit.Status.CLOSED, visit.getStatus());

        ArgumentCaptor<VisitNote> note = ArgumentCaptor.forClass(VisitNote.class);
        verify(visitNoteRepository).save(note.capture());
        assertTrue(note.getValue().getNote().startsWith("patient reports sore throat"));
        assertTrue(note.getValue().getNote().contains("Presenting complaint: cough"));
        assertTrue(note.getValue().getNote().contains("Working diagnosis: flu"));

        verify(billService).updateDiscounts(eq(tenantId), eq(userId), eq(bill.getId()),
                argThat(d -> d.getDoctorDiscountPct() == 10 && d.getPharmacyDiscountPct() == 5
                        && d.getTreatmentDiscountPct() == 15));
    }

    @Test
    void completeAlsoServesTheVisitsQueueEntry() {
        QueueEntry entry = QueueEntry.builder().id(UUID.randomUUID()).status(QueueEntry.Status.IN_PROGRESS).build();
        visit.setQueueEntry(entry);
        givenBillFor(currentBill());

        service.complete(tenantId, userId, visitId);

        assertEquals(Visit.Status.CLOSED, visit.getStatus());
        assertEquals(QueueEntry.Status.SERVED, entry.getStatus());
        assertNotNull(entry.getServedAt());
        verify(queueEntryRepository).save(entry);
    }

    private BillResponseDto currentBill() {
        BillResponseDto bill = new BillResponseDto();
        bill.setId(UUID.randomUUID());
        bill.setCalculatedAt(LocalDateTime.now());
        bill.setIsStale(false);
        return bill;
    }

    private void givenBillFor(BillResponseDto bill) {
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.of(existingDraft(2L)));
        Prescription prescription = new Prescription();
        prescription.setId(UUID.randomUUID());
        when(prescriptionRepository.findByVisitId(visitId)).thenReturn(Optional.of(prescription));
        if (bill == null) {
            when(billService.getBillByPrescriptionId(tenantId, prescription.getId()))
                    .thenThrow(new com.anucode.dispensary.exception.NotFoundException("Bill not found"));
        } else {
            when(billService.getBillByPrescriptionId(tenantId, prescription.getId())).thenReturn(bill);
        }
    }

    @Test
    void completeRejectedWhenThereIsNoBill() {
        givenBillFor(null);

        InvalidRequestException ex = assertThrows(InvalidRequestException.class,
                () -> service.complete(tenantId, userId, visitId));

        assertTrue(ex.getMessage().toLowerCase().contains("no bill"));
        assertEquals(Visit.Status.OPEN, visit.getStatus()); // the visit stays open
        verify(visitNoteRepository, never()).save(any());
    }

    @Test
    void completeRejectedWhenTheBillWasNeverCalculated() {
        BillResponseDto bill = currentBill();
        bill.setCalculatedAt(null);
        givenBillFor(bill);

        InvalidRequestException ex = assertThrows(InvalidRequestException.class,
                () -> service.complete(tenantId, userId, visitId));

        assertTrue(ex.getMessage().toLowerCase().contains("not been calculated"));
        assertEquals(Visit.Status.OPEN, visit.getStatus());
        verify(billService, never()).updateDiscounts(any(), any(), any(), any());
    }

    @Test
    void completeRejectedWhenTheBillIsStale() {
        BillResponseDto bill = currentBill();
        bill.setIsStale(true);
        givenBillFor(bill);

        InvalidRequestException ex = assertThrows(InvalidRequestException.class,
                () -> service.complete(tenantId, userId, visitId));

        assertTrue(ex.getMessage().toLowerCase().contains("recalculate"));
        assertEquals(Visit.Status.OPEN, visit.getStatus());
        verify(visitNoteRepository, never()).save(any());
    }

    @Test
    void completeRejectedWhenVisitNotOpenOrDraftNotActive() {
        visit.setStatus(Visit.Status.CLOSED);
        assertThrows(InvalidRequestException.class, () -> service.complete(tenantId, userId, visitId));

        visit.setStatus(Visit.Status.OPEN);
        VisitConsultation abandoned = existingDraft(1L);
        abandoned.setStatus(VisitConsultation.Status.ABANDONED);
        when(consultationRepository.findByTenantIdAndVisitId(tenantId, visitId)).thenReturn(Optional.of(abandoned));
        assertThrows(InvalidRequestException.class, () -> service.complete(tenantId, userId, visitId));
        verify(visitNoteRepository, never()).save(any());
    }
}
