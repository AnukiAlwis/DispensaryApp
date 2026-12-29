package com.anucode.dispensary.services;

import com.anucode.dispensary.config.AppConfig;
import com.anucode.dispensary.config.VisitQueueBackfill;
import com.anucode.dispensary.dtos.QueueResponseDto;
import com.anucode.dispensary.dtos.VisitBookingResponseDto;
import com.anucode.dispensary.dtos.VisitResponseDto;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.exception.DuplicateQueueEntryException;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.exception.NotFoundException;
import com.anucode.dispensary.repos.PrescriptionRepository;
import com.anucode.dispensary.repos.QueueEntryRepository;
import com.anucode.dispensary.repos.VisitRepository;
import com.anucode.dispensary.services.serviceImpl.QueueServiceImpl;
import com.anucode.dispensary.services.serviceImpl.VisitBookingServiceImpl;
import com.anucode.dispensary.services.serviceImpl.VisitServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** Bug 1 (Bugs-2026-12-28): a visit and its queue entry are linked, created together and kept in step. */
@DataJpaTest
@Import({VisitBookingServiceImpl.class, QueueServiceImpl.class, VisitServiceImpl.class,
        VisitQueueBackfill.class, AppConfig.class})
class VisitQueueLinkDataTest {

    @Autowired TestEntityManager em;
    @Autowired JdbcTemplate jdbc;
    @Autowired VisitBookingService booking;
    @Autowired QueueService queueService;
    @Autowired VisitService visitService;
    @Autowired VisitQueueBackfill backfill;
    @Autowired VisitRepository visitRepository;
    @Autowired QueueEntryRepository queueRepository;
    @Autowired PrescriptionRepository prescriptionRepository;

    @MockitoBean PrescriptionService prescriptionService;
    @MockitoBean BillService billService;
    @MockitoBean VisitConsultationService visitConsultationService;
    @MockitoBean VisitClinicalSectionService clinicalSectionService;

    Tenant clinicA, clinicB;
    User drNimal, nurse, drOtherClinic;
    Patient sunil, otherClinicPatient;

    @BeforeEach
    void setUp() {
        clinicA = em.persist(Tenant.builder().code("HMA001").name("Clinic A").build());
        clinicB = em.persist(Tenant.builder().code("OTHER").name("Clinic B").build());
        Role doctorRole = em.persist(Role.builder().name("DOCTOR").isSystem(true).build());
        Role nurseRole = em.persist(Role.builder().name("NURSE").isSystem(true).build());
        drNimal = user(clinicA, "nimal", doctorRole);
        nurse = user(clinicA, "jane", nurseRole);
        drOtherClinic = user(clinicB, "other", doctorRole);
        sunil = em.persist(Patient.builder().tenant(clinicA).firstName("Sunil").lastName("Jayasinghe").build());
        otherClinicPatient = em.persist(Patient.builder().tenant(clinicB).firstName("Kamal").lastName("Silva").build());
    }

    private User user(Tenant tenant, String username, Role role) {
        return em.persist(User.builder().tenant(tenant).username(username).fullName(username)
                .passwordHash("x").isActive(true).mustResetPassword(false)
                .doctorCharge(new BigDecimal("1500")).roles(Set.of(role)).build());
    }

    private VisitBookingResponseDto book() {
        return booking.book(clinicA.getId(), nurse.getId(), sunil.getId(), drNimal.getId());
    }

    private QueueEntry entry(UUID id) {
        em.flush();
        em.clear();
        return queueRepository.findById(id).orElseThrow();
    }

    private Visit visit(UUID id) {
        em.flush();
        em.clear();
        return visitRepository.findById(id).orElseThrow();
    }

    /** The mocked prescription and bill services persist real rows, so get-or-create can be checked. */
    private void prescriptionAndBillAreReallyCreated() {
        when(prescriptionService.createPrescription(eq(clinicA.getId()), any(), any())).thenAnswer(inv -> {
            com.anucode.dispensary.dtos.PrescriptionRequestDto r = inv.getArgument(2);
            Visit v = visitRepository.findById(r.getVisitId()).orElseThrow();
            return em.persist(Prescription.builder().tenant(clinicA).visit(v).patient(v.getPatient())
                    .doctor(drNimal).status(Prescription.Status.STARTED).build()).getId();
        });
        when(billService.createBill(eq(clinicA.getId()), any(), any())).thenAnswer(inv -> {
            com.anucode.dispensary.dtos.BillCreateDto r = inv.getArgument(2);
            Prescription p = prescriptionRepository.findByVisitId(r.getVisitId()).orElseThrow();
            return em.persist(Bill.builder().tenant(clinicA).patient(p.getPatient()).prescription(p)
                    .status(Bill.Status.DUE).build()).getId();
        });
    }

    // ---- booking ----

    @Test
    void bookingCreatesAVisitLinkedToANewQueueEntry() {
        VisitBookingResponseDto result = book();

        Visit visit = visit(result.getVisitId());
        assertEquals(result.getQueueId(), visit.getQueueEntry().getId());
        assertEquals(Visit.Status.OPEN, visit.getStatus());
        assertEquals(0, new BigDecimal("1500").compareTo(visit.getDoctorFee()));
        assertEquals(QueueEntry.Status.BOOKED, visit.getQueueEntry().getStatus());
        assertEquals(LocalDate.now(), visit.getQueueEntry().getQueueDate());
        assertEquals(1, result.getQueueNumber());

        VisitResponseDto dto = visitService.getVisitById(clinicA.getId(), visit.getId());
        assertEquals(result.getQueueId(), dto.getQueueEntryId());
        assertEquals(1, dto.getQueueNumber());
        assertEquals("BOOKED", dto.getQueueStatus());
        assertEquals(visit.getId(), queueService.getQueueById(clinicA.getId(), result.getQueueId()).getVisitId());
    }

    @Test
    void anotherClinicsPatientOrDoctorIsNotFoundAndNothingIsSaved() {
        assertThrows(NotFoundException.class,
                () -> booking.book(clinicA.getId(), nurse.getId(), otherClinicPatient.getId(), drNimal.getId()));
        assertThrows(NotFoundException.class,
                () -> booking.book(clinicA.getId(), nurse.getId(), sunil.getId(), drOtherClinic.getId()));
        assertEquals(0, queueRepository.count());
        assertEquals(0, visitRepository.count());
    }

    @Test
    void aUserWithoutTheDoctorRoleCannotBeBookedAsTheDoctor() {
        InvalidRequestException e = assertThrows(InvalidRequestException.class,
                () -> booking.book(clinicA.getId(), nurse.getId(), sunil.getId(), nurse.getId()));
        assertEquals("Not a doctor", e.getMessage());
        assertEquals(0, queueRepository.count());
    }

    @Test
    void aSecondActiveBookingIsRefusedButAllowedOnceServed() {
        VisitBookingResponseDto first = book();
        assertThrows(DuplicateQueueEntryException.class, this::book);

        QueueEntry e = entry(first.getQueueId());
        e.setStatus(QueueEntry.Status.SERVED);
        em.flush();

        assertEquals(2, book().getQueueNumber());
    }

    @Test
    void theOldQueueEndpointCannotCreateAnything() {
        var response = new com.anucode.dispensary.controllers.QueueController(queueService).createQueue();
        assertEquals(410, response.getStatusCode().value());
        assertEquals("Use POST /visits", response.getBody().get("error"));
    }

    // ---- starting and finishing ----

    @Test
    void startReturnsTheLinkedVisitWithItsPrescriptionAndBillAndIsSafeToRepeat() {
        prescriptionAndBillAreReallyCreated();
        VisitBookingResponseDto b = book();
        queueService.checkIn(clinicA.getId(), nurse.getId(), b.getQueueId());

        QueueResponseDto first = queueService.startConsultation(clinicA.getId(), drNimal.getId(), b.getQueueId());
        QueueResponseDto again = queueService.startConsultation(clinicA.getId(), drNimal.getId(), b.getQueueId());

        assertEquals("IN_PROGRESS", first.getStatus());
        assertEquals(b.getVisitId(), first.getVisitId());
        assertNotNull(first.getPrescriptionId());
        assertNotNull(first.getBillId());
        assertEquals(first.getPrescriptionId(), again.getPrescriptionId());
        assertEquals(first.getBillId(), again.getBillId());
        verify(prescriptionService, times(1)).createPrescription(any(), any(), any());
        verify(billService, times(1)).createBill(any(), any(), any());
    }

    @Test
    void startUsesTheQueueEntrysOwnVisitWhenThePatientHasTwoOpenVisits() {
        prescriptionAndBillAreReallyCreated();
        User drShalini = user(clinicA, "shalini", drNimal.getRoles().iterator().next());
        VisitBookingResponseDto withNimal = book();
        VisitBookingResponseDto withShalini = booking.book(clinicA.getId(), nurse.getId(), sunil.getId(), drShalini.getId());
        queueService.checkIn(clinicA.getId(), nurse.getId(), withNimal.getQueueId());

        QueueResponseDto started = queueService.startConsultation(clinicA.getId(), drNimal.getId(), withNimal.getQueueId());

        assertEquals(withNimal.getVisitId(), started.getVisitId());
        assertNotEquals(withShalini.getVisitId(), started.getVisitId());
    }

    @Test
    void startOnAnUnlinkedQueueEntryFailsAndChangesNothing() {
        QueueEntry old = em.persist(QueueEntry.builder().tenant(clinicA).patient(sunil).doctor(drNimal)
                .status(QueueEntry.Status.CHECKED_IN_WAITING).queueDate(LocalDate.now()).queueNumber(1).build());

        InvalidRequestException e = assertThrows(InvalidRequestException.class,
                () -> queueService.startConsultation(clinicA.getId(), drNimal.getId(), old.getId()));
        assertEquals("This queue entry has no visit", e.getMessage());
        assertEquals(QueueEntry.Status.CHECKED_IN_WAITING, entry(old.getId()).getStatus());
    }

    @Test
    void servingTwiceIsHarmless() {
        prescriptionAndBillAreReallyCreated();
        VisitBookingResponseDto b = book();
        queueService.checkIn(clinicA.getId(), nurse.getId(), b.getQueueId());
        queueService.startConsultation(clinicA.getId(), drNimal.getId(), b.getQueueId());

        queueService.serve(clinicA.getId(), drNimal.getId(), b.getQueueId());
        QueueResponseDto again = queueService.serve(clinicA.getId(), drNimal.getId(), b.getQueueId());

        assertEquals("SERVED", again.getStatus());
    }

    @Test
    void aPatientCanBeServedTwiceByTheSameDoctorOnOneDay() {
        VisitBookingResponseDto first = book();
        entry(first.getQueueId()).setStatus(QueueEntry.Status.SERVED);
        em.flush();
        VisitBookingResponseDto second = book();
        entry(second.getQueueId()).setStatus(QueueEntry.Status.SERVED);

        assertDoesNotThrow(() -> em.flush());
    }

    // ---- keeping statuses in step ----

    @Test
    void noShowCancelsTheOpenVisitAndAbandonsItsDraft() {
        VisitBookingResponseDto b = book();

        queueService.markNoShow(clinicA.getId(), nurse.getId(), b.getQueueId());

        assertEquals(Visit.Status.CANCELLED, visit(b.getVisitId()).getStatus());
        verify(visitConsultationService).markAbandoned(b.getVisitId());
    }

    @Test
    void removeCancelsTheOpenVisit() {
        VisitBookingResponseDto b = book();

        queueService.remove(clinicA.getId(), nurse.getId(), b.getQueueId());

        assertEquals(Visit.Status.CANCELLED, visit(b.getVisitId()).getStatus());
    }

    @Test
    void cancellingAWaitingVisitRemovesItsQueueEntry() {
        VisitBookingResponseDto b = book();
        queueService.checkIn(clinicA.getId(), nurse.getId(), b.getQueueId());

        visitService.updateVisitStatus(clinicA.getId(), nurse.getId(), b.getVisitId(), "CANCELLED");

        assertEquals(QueueEntry.Status.REMOVED, entry(b.getQueueId()).getStatus());
        assertEquals(Visit.Status.CANCELLED, visit(b.getVisitId()).getStatus());
    }

    @Test
    void cancellingIsRefusedWhileTheConsultationIsInProgress() {
        prescriptionAndBillAreReallyCreated();
        VisitBookingResponseDto b = book();
        queueService.checkIn(clinicA.getId(), nurse.getId(), b.getQueueId());
        queueService.startConsultation(clinicA.getId(), drNimal.getId(), b.getQueueId());

        InvalidRequestException e = assertThrows(InvalidRequestException.class,
                () -> visitService.updateVisitStatus(clinicA.getId(), drNimal.getId(), b.getVisitId(), "CANCELLED"));
        assertEquals("Consultation in progress; finish or abandon it first", e.getMessage());
        assertEquals(Visit.Status.OPEN, visit(b.getVisitId()).getStatus());
    }

    // ---- backfill ----

    private Visit oldVisit(LocalDateTime at) {
        return em.persist(Visit.builder().tenant(clinicA).doctor(drNimal).patient(sunil)
                .visitTime(at).status(Visit.Status.OPEN).doctorFee(new BigDecimal("1500")).build());
    }

    private QueueEntry oldEntry(LocalDate day, int number) {
        return em.persist(QueueEntry.builder().tenant(clinicA).patient(sunil).doctor(drNimal)
                .status(QueueEntry.Status.SERVED).queueDate(day).queueNumber(number).build());
    }

    @Test
    void backfillLinksOnlyCertainMatchesAndIsSafeToRepeat() {
        LocalDate monday = LocalDate.of(2026, 12, 14);
        LocalDate tuesday = monday.plusDays(1);
        Visit clear = oldVisit(monday.atTime(9, 0));
        QueueEntry clearEntry = oldEntry(monday, 1);
        Visit unclear = oldVisit(tuesday.atTime(9, 0));     // two queue entries that day: not certain
        oldEntry(tuesday, 1);
        oldEntry(tuesday, 2);
        em.flush();

        VisitQueueBackfill.Result first = backfill.linkUnlinkedVisits();
        VisitQueueBackfill.Result second = backfill.linkUnlinkedVisits();

        assertEquals(1, first.linked());
        assertEquals(1, first.skipped());
        assertEquals(clearEntry.getId(), visit(clear.getId()).getQueueEntry().getId());
        assertNull(visit(unclear.getId()).getQueueEntry());
        assertEquals(0, second.linked());
        assertEquals(clearEntry.getId(), visit(clear.getId()).getQueueEntry().getId());
    }

    @Test
    void theOldQueueUniqueRuleIsDroppedAtStartup() {
        jdbc.execute("ALTER TABLE QUEUE_ENTRY ADD CONSTRAINT UK_OLD_QUEUE_RULE "
                + "UNIQUE (PATIENT_ID, DOCTOR_ID, QUEUE_DATE, STATUS)");

        backfill.dropOldQueueUniqueRule();

        List<String> left = jdbc.queryForList("SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS "
                + "WHERE TABLE_NAME = 'QUEUE_ENTRY' AND CONSTRAINT_NAME = 'UK_OLD_QUEUE_RULE'", String.class);
        assertTrue(left.isEmpty());
    }
}
