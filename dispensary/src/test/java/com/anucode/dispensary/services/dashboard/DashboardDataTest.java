package com.anucode.dispensary.services.dashboard;

import com.anucode.dispensary.dtos.dashboard.DashboardDtos.*;
import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.repos.BillRepository;
import com.anucode.dispensary.repos.DashboardQueries;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.Change;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.DiagnosisCount;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The dashboard queries and figures against a real (in-memory) database, with the clock fixed at
 * Monday 21 December 2026, 11:00. Clinic A has two doctors; clinic B's records must never show.
 */
@DataJpaTest
@Import(DashboardQueries.class)
class DashboardDataTest {

    static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 21, 11, 0);
    static final LocalDate TODAY = NOW.toLocalDate();
    static final LocalDate YESTERDAY = TODAY.minusDays(1);

    @Autowired TestEntityManager em;
    @Autowired DashboardQueries queries;
    @Autowired BillRepository billRepository;

    DashboardService service;

    Tenant clinicA, clinicB;
    User drNimal, drShalini, drOther;
    Medicine paracetamol;

    @BeforeEach
    void setUp() {
        Clock clock = Clock.fixed(NOW.atZone(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault());
        service = new DashboardServiceImpl(queries, clock);

        clinicA = em.persist(Tenant.builder().code("HMA001").name("Clinic A").build());
        clinicB = em.persist(Tenant.builder().code("OTHER").name("Clinic B").build());
        drNimal = doctor(clinicA, "nimal", "Dr. Nimal Perera");
        drShalini = doctor(clinicA, "shalini", "Dr. Shalini Wickrama");
        drOther = doctor(clinicB, "other", "Dr. Other Clinic");
        paracetamol = em.persist(Medicine.builder().tenant(clinicA).name("Paracetamol").build());
    }

    // ---- builders ----

    private User doctor(Tenant tenant, String username, String name) {
        return em.persist(User.builder().tenant(tenant).username(username).fullName(name)
                .passwordHash("x").isActive(true).mustResetPassword(false).build());
    }

    private Patient patient(Tenant tenant, String first, String last) {
        return em.persist(Patient.builder().tenant(tenant).firstName(first).lastName(last).build());
    }

    /** A served queue entry: checked in, consultation started after waitMin, served after consultMin. */
    private QueueEntry served(Tenant tenant, User doctor, Patient patient, LocalDateTime checkIn, int waitMin, int consultMin) {
        return em.persist(QueueEntry.builder().tenant(tenant).doctor(doctor).patient(patient)
                .status(QueueEntry.Status.SERVED).queueDate(checkIn.toLocalDate()).queueNumber(1)
                .createdAt(checkIn.minusMinutes(5)).checkedInAt(checkIn)
                .inProgressAt(checkIn.plusMinutes(waitMin)).servedAt(checkIn.plusMinutes(waitMin + consultMin))
                .build());
    }

    private QueueEntry queued(User doctor, Patient patient, QueueEntry.Status status, int number,
                              LocalDateTime checkIn, LocalDateTime started) {
        return em.persist(QueueEntry.builder().tenant(doctor.getTenant()).doctor(doctor).patient(patient)
                .status(status).queueDate(TODAY).queueNumber(number)
                .createdAt(checkIn == null ? NOW.minusHours(3) : checkIn.minusMinutes(5))
                .checkedInAt(checkIn).inProgressAt(started).build());
    }

    private Visit visit(User doctor, Patient patient, LocalDateTime at, Visit.Status status) {
        return em.persist(Visit.builder().tenant(doctor.getTenant()).doctor(doctor).patient(patient)
                .visitTime(at).createdAt(at).status(status).doctorFee(new BigDecimal("1500")).build());
    }

    private Prescription prescription(Visit visit) {
        return em.persist(Prescription.builder().tenant(visit.getTenant()).visit(visit).patient(visit.getPatient())
                .doctor(visit.getDoctor()).status(Prescription.Status.STARTED).build());
    }

    /** A calculated bill; fee and medicine with their discount percentages. */
    private Bill bill(Visit visit, Bill.Status status, LocalDateTime createdAt, String fee, int feePct,
                      String medicine, int medicinePct, String treatment, int treatmentPct) {
        Prescription prescription = prescription(visit);
        BigDecimal feeFinal = off(fee, feePct), medicineFinal = off(medicine, medicinePct), treatmentFinal = off(treatment, treatmentPct);
        return em.persist(Bill.builder().tenant(visit.getTenant()).patient(visit.getPatient()).prescription(prescription)
                .doctorFee(new BigDecimal(fee)).doctorDiscountPct(feePct).doctorFeeFinal(feeFinal)
                .medicineTotal(new BigDecimal(medicine)).pharmacyDiscountPct(medicinePct).medicineTotalFinal(medicineFinal)
                .treatmentTotal(new BigDecimal(treatment)).treatmentDiscountPct(treatmentPct).treatmentTotalFinal(treatmentFinal)
                .grandTotal(feeFinal.add(medicineFinal).add(treatmentFinal))
                .calculatedAt(createdAt).status(status).createdAt(createdAt).build());
    }

    private static BigDecimal off(String amount, int pct) {
        BigDecimal a = new BigDecimal(amount);
        return a.subtract(a.multiply(BigDecimal.valueOf(pct)).divide(BigDecimal.valueOf(100)));
    }

    private VisitConsultation consultation(Visit visit, VisitConsultation.Status status, String diagnosis) {
        return em.persist(VisitConsultation.builder().tenant(visit.getTenant()).visit(visit)
                .status(status).workingDiagnosis(diagnosis).build());
    }

    private static void assertAmount(String expected, BigDecimal actual) {
        assertNotNull(actual);
        assertEquals(0, new BigDecimal(expected).compareTo(actual), () -> "expected " + expected + " but was " + actual);
    }

    // ---- My day ----

    @Test
    void myDayShowsOnlyTheSignedInDoctorsPatientsAndMoney() {
        Patient kamal = patient(clinicA, "Kamal", "Fernando");
        Patient dilini = patient(clinicA, "Dilini", "Herath");
        // Dr Nimal: two patients today, one by this time yesterday
        served(clinicA, drNimal, kamal, NOW.minusHours(2), 10, 8);
        served(clinicA, drNimal, dilini, NOW.minusHours(1), 20, 12);
        served(clinicA, drNimal, kamal, YESTERDAY.atTime(9, 0), 5, 5);
        served(clinicA, drNimal, dilini, YESTERDAY.atTime(15, 0), 5, 5); // after 11:00 yesterday: not compared
        // Dr Shalini sees someone too
        served(clinicA, drShalini, patient(clinicA, "Sanduni", "Perera"), NOW.minusHours(1), 5, 5);
        // Money: fees 1,000 and 1,500 with 20% off the second; Shalini's bill must not count
        bill(visit(drNimal, kamal, NOW.minusHours(2), Visit.Status.OPEN), Bill.Status.PAID, NOW.minusHours(2), "1000", 0, "300", 0, "0", 0);
        bill(visit(drNimal, dilini, NOW.minusHours(1), Visit.Status.OPEN), Bill.Status.PAID, NOW.minusHours(1), "1500", 20, "0", 0, "400", 25);
        bill(visit(drShalini, dilini, NOW.minusMinutes(30), Visit.Status.OPEN), Bill.Status.PAID, NOW.minusMinutes(30), "9000", 0, "0", 0, "0", 0);
        // Another clinic's doctor with the same shape of data
        served(clinicB, drOther, patient(clinicB, "Far", "Away"), NOW.minusHours(1), 5, 5);

        DoctorActivityDto activity = service.doctorActivity(clinicA.getId(), drNimal.getId(), DashboardPeriod.TODAY);
        assertEquals(2, activity.patientsSeen());
        assertEquals(Change.UP, activity.patientsSeenChange().change());
        assertEquals(100, activity.patientsSeenChange().percent(), "2 today against 1 by 11:00 yesterday");
        assertEquals(10.0, activity.consultation().minutes(), 0.001);
        assertEquals(2, activity.consultation().count());
        assertEquals(NOW, activity.period().to());
        assertEquals(YESTERDAY.atTime(11, 0), activity.period().previousTo());

        DoctorMoneyDto money = service.doctorMoney(clinicA.getId(), drNimal.getId(), DashboardPeriod.TODAY);
        assertAmount("2200", money.feesEarned());
        assertAmount(String.valueOf(300 + 100), money.discountsGiven()); // doctor 300 + treatment 100
        assertEquals(2, money.paidBills());
        assertEquals(Change.NEW, money.feesEarnedChange().change(), "no fees yesterday");
    }

    @Test
    void queueNowShowsWaitingNextPatientAndTheConsultationInProgress() {
        Patient first = patient(clinicA, "Kamala", "Silva");
        Patient second = patient(clinicA, "Ruwan", "Fernando");
        Patient current = patient(clinicA, "Nuwan", "Bandara");
        queued(drNimal, second, QueueEntry.Status.CHECKED_IN_WAITING, 11, NOW.minusMinutes(20), null);
        queued(drNimal, first, QueueEntry.Status.CHECKED_IN_WAITING, 12, NOW.minusMinutes(30), null);
        queued(drNimal, patient(clinicA, "Not", "Arrived"), QueueEntry.Status.BOOKED, 13, null, null);
        queued(drNimal, current, QueueEntry.Status.IN_PROGRESS, 10, NOW.minusMinutes(40), NOW.minusMinutes(14));
        queued(drShalini, patient(clinicA, "Other", "Doctor"), QueueEntry.Status.CHECKED_IN_WAITING, 1, NOW.minusHours(2), null);

        DoctorQueueDto queue = service.doctorQueue(clinicA.getId(), drNimal.getId());

        assertEquals(2, queue.waiting());
        assertEquals(30L, queue.longestWaitMinutes());
        assertEquals("Kamala Silva", queue.next().patientName(), "the earliest check-in is next");
        assertEquals(12, queue.next().queueNumber());
        assertEquals("Nuwan Bandara", queue.inConsultation().patientName());
        assertEquals(14, queue.inConsultation().minutes());
    }

    @Test
    void nobodyWaiting() {
        DoctorQueueDto queue = service.doctorQueue(clinicA.getId(), drNimal.getId());

        assertEquals(0, queue.waiting());
        assertNull(queue.next());
        assertNull(queue.longestWaitMinutes());
        assertNull(queue.inConsultation());
    }

    @Test
    void unfinishedWorkListsForgottenConsultationsAndUncalculatedBillsOldestFirst() {
        Patient sunil = patient(clinicA, "Sunil", "Jayasinghe");
        Patient anoma = patient(clinicA, "Anoma", "Dias");
        Patient done = patient(clinicA, "All", "Done");
        Visit forgotten = visit(drNimal, sunil, YESTERDAY.atTime(16, 40), Visit.Status.OPEN);
        consultation(forgotten, VisitConsultation.Status.ACTIVE, null);
        prescription(forgotten);

        Visit unbilled = visit(drNimal, anoma, NOW.minusHours(2), Visit.Status.OPEN);
        consultation(unbilled, VisitConsultation.Status.COMPLETED, "Gastritis");
        Prescription p = prescription(unbilled);
        em.persist(PrescriptionItem.builder().prescription(p).medicine(paracetamol).qtyPrescribed(10).build());
        em.persist(Bill.builder().tenant(clinicA).patient(anoma).prescription(p).status(Bill.Status.DUE).build());

        // Not unfinished: an empty uncalculated bill, a completed visit, a cancelled visit, another doctor's
        Visit empty = visit(drNimal, done, NOW.minusHours(3), Visit.Status.OPEN);
        em.persist(Bill.builder().tenant(clinicA).patient(done).prescription(prescription(empty)).status(Bill.Status.DUE).build());
        consultation(visit(drNimal, done, NOW.minusHours(4), Visit.Status.CLOSED), VisitConsultation.Status.COMPLETED, "Flu");
        consultation(visit(drNimal, done, NOW.minusDays(3), Visit.Status.CANCELLED), VisitConsultation.Status.ACTIVE, null);
        consultation(visit(drShalini, done, NOW.minusDays(2), Visit.Status.OPEN), VisitConsultation.Status.ACTIVE, null);

        List<UnfinishedItemDto> items = service.doctorUnfinished(clinicA.getId(), drNimal.getId()).items();

        assertEquals(2, items.size());
        assertEquals("Sunil Jayasinghe", items.get(0).patientName());
        assertEquals("CONSULTATION_NOT_COMPLETED", items.get(0).kind());
        assertEquals(YESTERDAY.atTime(16, 40), items.get(0).since());
        assertFalse(items.get(0).inConsultationNow());
        assertEquals("Anoma Dias", items.get(1).patientName());
        assertEquals("BILL_NOT_CALCULATED", items.get(1).kind());
    }

    @Test
    void theConsultationInProgressNowIsMarkedAndListedOnce() {
        Patient nuwan = patient(clinicA, "Nuwan", "Bandara");
        queued(drNimal, nuwan, QueueEntry.Status.IN_PROGRESS, 3, NOW.minusMinutes(30), NOW.minusMinutes(10));
        Visit today = visit(drNimal, nuwan, NOW.minusMinutes(10), Visit.Status.OPEN);
        consultation(today, VisitConsultation.Status.ACTIVE, null);
        Prescription p = prescription(today);
        em.persist(PrescriptionItem.builder().prescription(p).medicine(paracetamol).qtyPrescribed(5).build());
        em.persist(Bill.builder().tenant(clinicA).patient(nuwan).prescription(p).status(Bill.Status.DUE).build());

        List<UnfinishedItemDto> items = service.doctorUnfinished(clinicA.getId(), drNimal.getId()).items();

        assertEquals(1, items.size(), "consultation and its bill are the same visit");
        assertTrue(items.get(0).inConsultationNow());
        assertEquals("CONSULTATION_NOT_COMPLETED", items.get(0).kind());
    }

    @Test
    void clinicalPictureCountsDiagnosisEntriesAndNewPatients() {
        Patient firstTimer = patient(clinicA, "First", "Timer");
        Patient regular = patient(clinicA, "Regular", "Patient");
        served(clinicA, drNimal, regular, LocalDateTime.of(2026, 10, 3, 9, 0), 5, 5); // first came in October
        served(clinicA, drNimal, regular, NOW.minusHours(2), 5, 5);
        served(clinicA, drNimal, firstTimer, NOW.minusHours(1), 5, 5);
        consultation(visit(drNimal, regular, NOW.minusHours(2), Visit.Status.CLOSED), VisitConsultation.Status.COMPLETED, "Gastritis");
        consultation(visit(drNimal, firstTimer, NOW.minusHours(1), Visit.Status.CLOSED), VisitConsultation.Status.COMPLETED, "gastritis, GERD");
        consultation(visit(drNimal, regular, NOW.minusMinutes(50), Visit.Status.CLOSED), VisitConsultation.Status.COMPLETED, "Viral fever");
        consultation(visit(drNimal, regular, NOW.minusMinutes(40), Visit.Status.OPEN), VisitConsultation.Status.ACTIVE, "Not finished");
        consultation(visit(drShalini, regular, NOW.minusMinutes(30), Visit.Status.CLOSED), VisitConsultation.Status.COMPLETED, "Asthma");

        DoctorClinicalDto clinical = service.doctorClinical(clinicA.getId(), drNimal.getId(), DashboardPeriod.TODAY);

        assertEquals(List.of(new DiagnosisCount("Gastritis", 2), new DiagnosisCount("GERD", 1),
                new DiagnosisCount("Viral fever", 1)), clinical.topDiagnoses());
        assertEquals(3, clinical.completedConsultations());
        assertEquals(2, clinical.patientsSeen());
        assertEquals(1, clinical.newPatients());
        assertEquals(1, clinical.returningPatients());
    }

    // ---- Clinic ----

    @Test
    void clinicMoneyCoversAllDoctorsAndKeepsUnpaidBillsOutOfRevenue() {
        Patient p = patient(clinicA, "Kamal", "Fernando");
        bill(visit(drNimal, p, NOW.minusHours(3), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(3), "1500", 0, "1000", 10, "500", 0);
        bill(visit(drShalini, p, NOW.minusHours(2), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(2), "2000", 50, "0", 0, "0", 0);
        bill(visit(drShalini, p, NOW.minusHours(1), Visit.Status.OPEN), Bill.Status.DUE, NOW.minusHours(1), "1500", 0, "0", 0, "0", 0);
        bill(visit(drShalini, p, NOW.minusMinutes(30), Visit.Status.CANCELLED), Bill.Status.VOID, NOW.minusMinutes(30), "1500", 0, "0", 0, "0", 0);
        em.persist(Bill.builder().tenant(clinicA).patient(p).prescription(prescription(visit(drNimal, p, NOW.minusMinutes(20), Visit.Status.OPEN)))
                .status(Bill.Status.DUE).createdAt(NOW.minusMinutes(20)).build()); // not calculated: no amount owed yet
        bill(visit(drNimal, p, YESTERDAY.atTime(10, 0), Visit.Status.CLOSED), Bill.Status.PAID, YESTERDAY.atTime(10, 0), "2000", 0, "0", 0, "0", 0);
        bill(visit(drOther, patient(clinicB, "B", "Patient"), NOW.minusHours(1), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(1), "99999", 0, "0", 0, "0", 0);

        OwnerMoneyDto money = service.ownerMoney(clinicA.getId(), DashboardPeriod.TODAY);

        assertAmount("3900", money.revenue()); // 1500 + 900 + 500, plus 1000
        assertAmount(money.revenue().toPlainString(), money.split().total());
        assertAmount("2500", money.split().doctorFees());
        assertAmount("900", money.split().medicine());
        assertAmount("500", money.split().treatments());
        assertAmount("1100", money.discountsGiven()); // 100 medicine + 1000 doctor fee
        assertEquals(2, money.paidBills());
        assertAmount("1950", money.averageBill());
        assertAmount("1500", money.unpaidTotal());
        assertEquals(1, money.unpaidBills());
        assertEquals(95, money.revenueChange().percent(), "3,900 against 2,000 by 11:00 yesterday");

        RecordsPageDto<BillItemDto> paid = service.ownerBills(clinicA.getId(), DashboardPeriod.TODAY, true, 0, 10);
        assertEquals(2, paid.total());
        assertAmount("3900", paid.sum());
        assertEquals("Dr. Shalini Wickrama", paid.items().get(0).doctorName(), "newest first");
        RecordsPageDto<BillItemDto> unpaid = service.ownerBills(clinicA.getId(), DashboardPeriod.TODAY, false, 0, 10);
        assertEquals(1, unpaid.total());
    }

    @Test
    void doctorTableHasARowPerActiveDoctorAndTotals() {
        Patient a = patient(clinicA, "A", "One");
        Patient b = patient(clinicA, "B", "Two");
        served(clinicA, drNimal, a, NOW.minusHours(3), 10, 9);
        served(clinicA, drNimal, b, NOW.minusHours(2), 30, 9);
        served(clinicA, drShalini, a, NOW.minusHours(1), 20, 12);
        bill(visit(drNimal, a, NOW.minusHours(3), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(3), "1500", 0, "500", 0, "0", 0);
        bill(visit(drShalini, a, NOW.minusHours(1), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(1), "3000", 10, "0", 0, "0", 0);
        doctor(clinicA, "idle", "Dr. Idle"); // saw nobody, no bills

        OwnerDoctorsDto table = service.ownerDoctors(clinicA.getId(), DashboardPeriod.TODAY);

        assertEquals(2, table.rows().size(), "the idle doctor is left out");
        assertEquals("Dr. Shalini Wickrama", table.rows().get(0).doctorName(), "sorted by revenue");
        assertAmount("2700", table.rows().get(0).revenue());
        assertEquals(2, table.rows().get(1).patientsSeen());
        assertEquals(20.0, table.rows().get(1).waiting().minutes(), 0.001);
        assertEquals(3, table.totals().patientsSeen());
        assertAmount("4700", table.totals().revenue());
        assertAmount("300", table.totals().discounts());
        assertEquals(20.0, table.totals().waiting().minutes(), 0.001, "average of all 3 patients, not of the rows");
        assertEquals(10.0, table.totals().consultation().minutes(), 0.001);

        RecordsPageDto<VisitItemDto> nimalsVisits = service.ownerVisits(clinicA.getId(), DashboardPeriod.TODAY, drNimal.getId(), 0, 10);
        assertEquals(2, nimalsVisits.total());
        assertEquals(30L, nimalsVisits.items().get(0).waitingMinutes());
    }

    @Test
    void patientFlowWaitingNoShowsAndBusyHours() {
        Patient p = patient(clinicA, "P", "One");
        served(clinicA, drNimal, p, TODAY.atTime(8, 10), 10, 5);
        served(clinicA, drNimal, patient(clinicA, "Q", "Two"), TODAY.atTime(8, 40), 20, 5);
        served(clinicA, drShalini, patient(clinicA, "R", "Three"), TODAY.atTime(9, 5), 30, 5);
        served(clinicA, drNimal, p, YESTERDAY.atTime(8, 0), 24, 5);
        em.persist(QueueEntry.builder().tenant(clinicA).doctor(drNimal).patient(p).status(QueueEntry.Status.NO_SHOW)
                .queueDate(TODAY).queueNumber(9).createdAt(NOW.minusDays(1)).build());

        OwnerFlowDto flow = service.ownerFlow(clinicA.getId(), DashboardPeriod.TODAY);

        assertEquals(3, flow.patientsSeen());
        assertEquals(20.0, flow.waiting().minutes(), 0.001);
        assertEquals(3, flow.waiting().count());
        assertEquals(Change.DOWN, flow.waitingChange().change());
        assertAmount("-4", flow.waitingChange().difference());
        assertEquals(1, flow.noShows());
        assertEquals(24, flow.checkInsByHour().size());
        assertEquals(2L, flow.checkInsByHour().get(8));
        assertEquals(1L, flow.checkInsByHour().get(9));
        assertEquals("HOUR", flow.bucket());
        assertEquals(11, flow.patientsPerBucket().size(), "00:00 to 10:59");
        assertEquals(1, flow.patientsPerBucket().get(8).count(), "served 08:25");
        assertEquals(2, flow.patientsPerBucket().get(9).count(), "served 09:05 and 09:40");
        assertEquals(2, flow.newPatients(), "Q and R came for the first time");
        assertEquals(1, flow.returningPatients(), "P also came yesterday");
    }

    @Test
    void revenueSeriesHasOnePointPerDayWithLastMonthsSameDays() {
        Patient p = patient(clinicA, "P", "One");
        bill(visit(drNimal, p, LocalDateTime.of(2026, 12, 1, 9, 0), Visit.Status.CLOSED), Bill.Status.PAID,
                LocalDateTime.of(2026, 12, 1, 9, 0), "1000", 0, "0", 0, "0", 0);
        bill(visit(drNimal, p, LocalDateTime.of(2026, 12, 21, 9, 0), Visit.Status.CLOSED), Bill.Status.PAID,
                LocalDateTime.of(2026, 12, 21, 9, 0), "2000", 0, "0", 0, "0", 0);
        bill(visit(drNimal, p, LocalDateTime.of(2026, 11, 21, 10, 0), Visit.Status.CLOSED), Bill.Status.PAID,
                LocalDateTime.of(2026, 11, 21, 10, 0), "700", 0, "0", 0, "0", 0);
        bill(visit(drNimal, p, LocalDateTime.of(2026, 11, 21, 15, 0), Visit.Status.CLOSED), Bill.Status.PAID,
                LocalDateTime.of(2026, 11, 21, 15, 0), "5000", 0, "0", 0, "0", 0); // after 11:00: outside the compared span

        RevenueSeriesDto series = service.ownerRevenueSeries(clinicA.getId(), DashboardPeriod.THIS_MONTH);

        assertEquals("DAY", series.bucket());
        assertEquals(21, series.points().size(), "1 to 21 December");
        assertEquals(LocalDate.of(2026, 12, 1), series.points().get(0).date());
        assertAmount("1000", series.points().get(0).current());
        assertAmount("0", series.points().get(0).previous());
        assertAmount("2000", series.points().get(20).current());
        assertAmount("700", series.points().get(20).previous());
    }

    @Test
    void anotherClinicsDataNeverShows() {
        Patient b = patient(clinicB, "B", "Patient");
        served(clinicB, drOther, b, NOW.minusHours(1), 5, 5);
        bill(visit(drOther, b, NOW.minusHours(1), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(1), "5000", 0, "0", 0, "0", 0);

        assertAmount("0", service.ownerMoney(clinicA.getId(), DashboardPeriod.TODAY).revenue());
        assertEquals(0, service.ownerFlow(clinicA.getId(), DashboardPeriod.TODAY).patientsSeen());
        assertTrue(service.ownerDoctors(clinicA.getId(), DashboardPeriod.TODAY).rows().isEmpty());
        assertEquals(0, service.ownerBills(clinicA.getId(), DashboardPeriod.TODAY, true, 0, 10).total());
        // Even with clinic B's doctor id, clinic A's records are what is searched
        assertEquals(0, service.doctorActivity(clinicA.getId(), drOther.getId(), DashboardPeriod.TODAY).patientsSeen());
    }

    @Test
    void recordsArePagedNewestFirst() {
        Patient p = patient(clinicA, "P", "One");
        for (int i = 0; i < 12; i++) {
            bill(visit(drNimal, p, NOW.minusMinutes(60 - i), Visit.Status.CLOSED), Bill.Status.PAID,
                    NOW.minusMinutes(60 - i), "100", 0, "0", 0, "0", 0);
        }

        RecordsPageDto<BillItemDto> second = service.doctorBills(clinicA.getId(), drNimal.getId(), DashboardPeriod.TODAY, 1, 10);

        assertEquals(12, second.total());
        assertEquals(2, second.items().size());
        assertAmount("1200", second.sum());
        assertEquals(NOW.minusMinutes(60), second.items().get(1).date(), "the oldest is last");
    }

    // ---- Top bar charity ----

    @Test
    void topBarCharityIncludesTreatmentDiscounts() {
        Patient p = patient(clinicA, "P", "One");
        bill(visit(drNimal, p, NOW.minusHours(1), Visit.Status.CLOSED), Bill.Status.PAID, NOW.minusHours(1),
                "2000", 10, "1000", 5, "800", 50);

        BigDecimal charity = billRepository.sumCharityByDoctorAndDate(clinicA.getId(), drNimal.getId(), TODAY);

        assertAmount(String.valueOf(200 + 50 + 400), charity);
    }

    @Test
    void topBarCharityCopesWithBillsThatHaveNoTreatmentTotal() {
        Patient p = patient(clinicA, "P", "One");
        Visit v = visit(drNimal, p, NOW.minusHours(1), Visit.Status.CLOSED);
        em.persist(Bill.builder().tenant(clinicA).patient(p).prescription(prescription(v))
                .doctorFee(new BigDecimal("1000")).doctorDiscountPct(20).status(Bill.Status.PAID).createdAt(NOW.minusHours(1)).build());

        assertAmount("200", billRepository.sumCharityByDoctorAndDate(clinicA.getId(), drNimal.getId(), TODAY));
    }
}
