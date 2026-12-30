package com.anucode.dispensary.services;

import com.anucode.dispensary.entities.*;
import com.anucode.dispensary.repos.DashboardQueries;
import com.anucode.dispensary.services.dashboard.DashboardPeriod;
import com.anucode.dispensary.services.dashboard.DashboardServiceImpl;
import com.anucode.dispensary.services.serviceImpl.SummaryServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Import;

import java.math.BigDecimal;
import java.time.*;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The top bar's "Total Charity" must be the same figure as the dashboard's "Discounts given" for the
 * day: the doctor's paid bills created that day, before minus after discount for each part.
 */
@DataJpaTest
@Import({DashboardQueries.class, SummaryServiceImpl.class})
class SummaryCharityTest {

    static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 21, 11, 0);
    static final LocalDate TODAY = NOW.toLocalDate();

    @Autowired TestEntityManager em;
    @Autowired DashboardQueries queries;
    @Autowired SummaryServiceImpl summaryService;

    Tenant clinicA, clinicB;
    User drNimal, drShalini, drOther;

    @BeforeEach
    void setUp() {
        clinicA = em.persist(Tenant.builder().code("HMA001").name("Clinic A").build());
        clinicB = em.persist(Tenant.builder().code("OTHER").name("Clinic B").build());
        drNimal = doctor(clinicA, "nimal", "Dr. Nimal Perera");
        drShalini = doctor(clinicA, "shalini", "Dr. Shalini Wickrama");
        drOther = doctor(clinicB, "other", "Dr. Other Clinic");
    }

    // ---- builders ----

    private User doctor(Tenant tenant, String username, String name) {
        return em.persist(User.builder().tenant(tenant).username(username).fullName(name)
                .passwordHash("x").isActive(true).mustResetPassword(false).build());
    }

    private Patient patient(Tenant tenant) {
        return em.persist(Patient.builder().tenant(tenant).firstName("P").lastName("One").build());
    }

    private Prescription prescription(User doctor, Patient patient, LocalDateTime at) {
        Visit visit = em.persist(Visit.builder().tenant(doctor.getTenant()).doctor(doctor).patient(patient)
                .visitTime(at).createdAt(at).status(Visit.Status.CLOSED).doctorFee(new BigDecimal("1500")).build());
        return em.persist(Prescription.builder().tenant(doctor.getTenant()).visit(visit).patient(patient)
                .doctor(doctor).status(Prescription.Status.STARTED).build());
    }

    /** A calculated bill: fee, medicine and treatment with their discount percentages. */
    private Bill bill(User doctor, Bill.Status status, LocalDateTime createdAt, String fee, int feePct,
                      String medicine, int medicinePct, String treatment, int treatmentPct) {
        Patient patient = patient(doctor.getTenant());
        BigDecimal feeFinal = off(fee, feePct), medicineFinal = off(medicine, medicinePct), treatmentFinal = off(treatment, treatmentPct);
        return em.persist(Bill.builder().tenant(doctor.getTenant()).patient(patient)
                .prescription(prescription(doctor, patient, createdAt))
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

    private BigDecimal charity(User doctor, LocalDate day) {
        return summaryService.getDailySummary(doctor.getTenant().getId(), doctor.getId(), day).getTotalCharity();
    }

    private static void assertAmount(String expected, BigDecimal actual) {
        assertNotNull(actual);
        assertEquals(0, new BigDecimal(expected).compareTo(actual), () -> "expected " + expected + " but was " + actual);
    }

    // ---- tests ----

    @Test
    void unpaidBillsAreNotCountedAsCharity() {
        bill(drNimal, Bill.Status.PAID, NOW.minusHours(2), "1000", 10, "500", 20, "0", 0);  // 100 + 100
        bill(drNimal, Bill.Status.DUE, NOW.minusHours(1), "1500", 20, "0", 0, "0", 0);      // 300, unpaid

        assertAmount("200", charity(drNimal, TODAY));
    }

    @Test
    void charityIsTheSameFigureAsTheDashboardsDiscountsGiven() {
        bill(drNimal, Bill.Status.PAID, NOW.minusHours(3), "2000", 10, "1000", 5, "800", 50);
        bill(drNimal, Bill.Status.PAID, NOW.minusHours(2), "1500", 0, "300", 0, "0", 0);
        bill(drNimal, Bill.Status.DUE, NOW.minusHours(1), "1500", 20, "0", 0, "0", 0);
        bill(drNimal, Bill.Status.VOID, NOW.minusMinutes(30), "1500", 50, "0", 0, "0", 0);

        Clock clock = Clock.fixed(NOW.atZone(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault());
        BigDecimal dashboard = new DashboardServiceImpl(queries, clock)
                .doctorMoney(clinicA.getId(), drNimal.getId(), DashboardPeriod.TODAY).discountsGiven();

        assertAmount("650", dashboard);
        assertAmount(dashboard.toPlainString(), charity(drNimal, TODAY));
    }

    @Test
    void treatmentDiscountIsCounted() {
        bill(drNimal, Bill.Status.PAID, NOW.minusHours(1), "2000", 10, "1000", 5, "800", 50);
        bill(drNimal, Bill.Status.DUE, NOW.minusMinutes(30), "0", 0, "0", 0, "800", 50);   // unpaid treatment discount

        assertAmount(String.valueOf(200 + 50 + 400), charity(drNimal, TODAY));
    }

    @Test
    void otherDoctorsOtherClinicsAndOtherDaysAreLeftOut() {
        bill(drNimal, Bill.Status.PAID, NOW.minusHours(1), "1000", 10, "0", 0, "0", 0);                   // 100: counts
        bill(drShalini, Bill.Status.PAID, NOW.minusHours(1), "1000", 50, "0", 0, "0", 0);                 // other doctor
        bill(drOther, Bill.Status.PAID, NOW.minusHours(1), "1000", 50, "0", 0, "0", 0);                   // other clinic
        bill(drNimal, Bill.Status.PAID, TODAY.minusDays(1).atTime(23, 59, 59), "1000", 50, "0", 0, "0", 0); // yesterday
        bill(drNimal, Bill.Status.PAID, TODAY.plusDays(1).atStartOfDay(), "1000", 50, "0", 0, "0", 0);     // tomorrow
        bill(drNimal, Bill.Status.DUE, NOW.minusMinutes(30), "1000", 50, "0", 0, "0", 0);                 // not paid yet

        assertAmount("100", charity(drNimal, TODAY));
        assertAmount("500", charity(drNimal, TODAY.minusDays(1)));
    }

    @Test
    void noPaidBillsMeansZeroCharity() {
        bill(drNimal, Bill.Status.DUE, NOW.minusHours(1), "1000", 50, "0", 0, "0", 0);

        assertAmount("0", charity(drNimal, TODAY));
    }

    @Test
    void discountIsBeforeMinusAfterWithMissingAmountsAsZeroAndNeverNegative() {
        // A paid bill with only a doctor fee (no medicine or treatment amounts, no percentage recorded):
        // the discount is the amount before minus the amount after
        Patient p = patient(clinicA);
        em.persist(Bill.builder().tenant(clinicA).patient(p).prescription(prescription(drNimal, p, NOW.minusHours(2)))
                .doctorFee(new BigDecimal("1000")).doctorFeeFinal(new BigDecimal("800"))
                .grandTotal(new BigDecimal("800")).status(Bill.Status.PAID).createdAt(NOW.minusHours(2)).build());
        // A paid bill whose final amount is above the amount before discount: no negative charity
        Patient q = patient(clinicA);
        em.persist(Bill.builder().tenant(clinicA).patient(q).prescription(prescription(drNimal, q, NOW.minusHours(1)))
                .doctorFee(new BigDecimal("1000")).doctorFeeFinal(new BigDecimal("1200"))
                .grandTotal(new BigDecimal("1200")).status(Bill.Status.PAID).createdAt(NOW.minusHours(1)).build());

        assertAmount("200", charity(drNimal, TODAY));
    }
}
