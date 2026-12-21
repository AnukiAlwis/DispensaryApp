package com.anucode.dispensary.services.dashboard;

import com.anucode.dispensary.services.dashboard.DashboardDefinitions.*;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class DashboardDefinitionsTest {

    private static BigDecimal lkr(String amount) {
        return new BigDecimal(amount);
    }

    /** A calculated bill: each part with its discount percentage, grand total as the bill service sets it. */
    private static BillAmounts bill(String fee, int feePct, String medicine, int medicinePct, String treatment, int treatmentPct) {
        BigDecimal feeFinal = afterDiscount(lkr(fee), feePct);
        BigDecimal medicineFinal = afterDiscount(lkr(medicine), medicinePct);
        BigDecimal treatmentFinal = afterDiscount(lkr(treatment), treatmentPct);
        return new BillAmounts(feeFinal.add(medicineFinal).add(treatmentFinal),
                lkr(fee), feeFinal, lkr(medicine), medicineFinal, lkr(treatment), treatmentFinal);
    }

    private static BigDecimal afterDiscount(BigDecimal amount, int pct) {
        return amount.subtract(amount.multiply(BigDecimal.valueOf(pct)).divide(BigDecimal.valueOf(100)));
    }

    private static void assertAmount(String expected, BigDecimal actual) {
        assertEquals(0, lkr(expected).compareTo(actual), () -> "expected " + expected + " but was " + actual);
    }

    // ---- Money ----

    @Test
    void theRevenueSplitAddsUpToRevenue() {
        List<BillAmounts> bills = List.of(
                bill("1500", 0, "820.50", 10, "500", 0),
                bill("1500", 20, "0", 0, "1200", 25),
                bill("1000", 0, "333.33", 0, "0", 0));

        BigDecimal revenue = DashboardDefinitions.revenue(bills);
        RevenueSplit split = DashboardDefinitions.revenueSplit(bills);

        assertAmount(revenue.toPlainString(), split.total());
        assertAmount("3700", split.doctorFees());
        assertAmount("1071.78", split.medicine());
        assertAmount("1400", split.treatments());
    }

    @Test
    void feesAndDiscountsForTheDoctorExample() {
        // Two paid bills with doctor fees of 1,000 and 1,500, the second with a 20% doctor discount
        List<BillAmounts> bills = List.of(bill("1000", 0, "0", 0, "0", 0), bill("1500", 20, "0", 0, "0", 0));

        assertAmount("2200", DashboardDefinitions.feesEarned(bills));
        assertAmount("300", DashboardDefinitions.discountsGiven(bills));
    }

    @Test
    void discountsGivenIncludeDoctorMedicineAndTreatmentDiscounts() {
        BillAmounts b = bill("2000", 10, "1000", 5, "800", 50);

        assertAmount(String.valueOf(200 + 50 + 400), DashboardDefinitions.discountsGiven(List.of(b)));
    }

    @Test
    void missingAmountsCountAsZero() {
        BillAmounts oldBill = new BillAmounts(lkr("1500"), lkr("1500"), lkr("1500"), null, null, null, null);

        assertAmount("1500", DashboardDefinitions.revenue(List.of(oldBill)));
        assertAmount("0", DashboardDefinitions.discountsGiven(List.of(oldBill)));
        assertAmount("1500", DashboardDefinitions.revenueSplit(List.of(oldBill)).total());
    }

    @Test
    void averageBillIsRevenueDividedByTheNumberOfPaidBills() {
        assertAmount("3033.98", DashboardDefinitions.averageBill(lkr("1250000"), 412));
        assertNull(DashboardDefinitions.averageBill(BigDecimal.ZERO, 0));
    }

    // ---- Time ----

    private static final LocalDateTime NINE = LocalDateTime.of(2026, 12, 21, 9, 0);

    private static QueueTimes visit(Integer checkInMinute, Integer startMinute, Integer servedMinute) {
        return new QueueTimes(
                checkInMinute == null ? null : NINE.plusMinutes(checkInMinute),
                startMinute == null ? null : NINE.plusMinutes(startMinute),
                servedMinute == null ? null : NINE.plusMinutes(servedMinute));
    }

    @Test
    void waitingTimeIsCheckInToConsultationStart() {
        // Waited 10, 20 and 30 minutes
        Average average = DashboardDefinitions.averageWaitingTime(List.of(
                visit(0, 10, 15), visit(0, 20, 30), visit(0, 30, 40)));

        assertEquals(20.0, average.minutes(), 0.0001);
        assertEquals(3, average.count());
    }

    @Test
    void consultationTimeIsStartToServed() {
        Average average = DashboardDefinitions.averageConsultationTime(List.of(visit(0, 10, 15), visit(0, 20, 32)));

        assertEquals(8.5, average.minutes(), 0.0001);
        assertEquals(2, average.count());
    }

    @Test
    void visitsWithMissingOrBackwardsTimesAreLeftOut() {
        Average average = DashboardDefinitions.averageWaitingTime(List.of(
                visit(0, 12, 20),       // counted: 12 min
                visit(null, 10, 20),    // never checked in
                visit(0, null, null),   // still waiting
                visit(30, 10, 40)));    // started before check-in: bad data

        assertEquals(12.0, average.minutes(), 0.0001);
        assertEquals(1, average.count(), "the note says 'average of 1 patient'");
    }

    @Test
    void noVisitsMeansNoAverage() {
        Average average = DashboardDefinitions.averageWaitingTime(List.of());

        assertNull(average.minutes());
        assertEquals(0, average.count());
    }

    // ---- Comparison ----

    @Test
    void comparisonIsAWholeNumberPercentage() {
        Comparison up = DashboardDefinitions.compare(12, 10);
        assertEquals(Change.UP, up.change());
        assertEquals(20, up.percent());
        assertAmount("2", up.difference());

        Comparison down = DashboardDefinitions.compare(lkr("950"), lkr("1000"));
        assertEquals(Change.DOWN, down.change());
        assertEquals(-5, down.percent());

        assertEquals(33, DashboardDefinitions.compare(4, 3).percent(), "33.3% rounds to 33");
        assertEquals(Change.SAME, DashboardDefinitions.compare(7, 7).change());
    }

    @Test
    void whenThePreviousValueWasZeroItReadsNew() {
        Comparison c = DashboardDefinitions.compare(5, 0);

        assertEquals(Change.NEW, c.change());
        assertNull(c.percent());
    }

    @Test
    void whenBothAreZeroNothingIsShown() {
        Comparison c = DashboardDefinitions.compare(0, 0);

        assertEquals(Change.NONE, c.change());
        assertNull(c.percent());
    }

    @Test
    void waitingTimeDropIsShownInMinutes() {
        Comparison c = DashboardDefinitions.compare(new Average(21.0, 486), new Average(24.0, 440));

        assertEquals(Change.DOWN, c.change());
        assertAmount("-3", c.difference());
    }

    @Test
    void averagesWithNoRecordsAreNotCompared() {
        assertEquals(Change.NONE, DashboardDefinitions.compare(new Average(21.0, 4), new Average(null, 0)).change());
        assertEquals(Change.NONE, DashboardDefinitions.compare(new Average(null, 0), new Average(9.0, 3)).change());
    }

    // ---- Patients ----

    @Test
    void newPatientsHadTheirFirstVisitInThePeriod() {
        DateRange thisWeek = new DateRange(LocalDateTime.of(2026, 12, 21, 0, 0), LocalDateTime.of(2026, 12, 24, 11, 0));
        UUID returningA = UUID.randomUUID(), returningB = UUID.randomUUID(), firstTime = UUID.randomUUID();

        NewAndReturning result = DashboardDefinitions.newAndReturning(
                List.of(returningA, returningB, firstTime, returningA), // seen twice still counts once
                Map.of(returningA, LocalDateTime.of(2025, 3, 2, 10, 0),
                        returningB, LocalDateTime.of(2026, 12, 20, 23, 59),
                        firstTime, LocalDateTime.of(2026, 12, 21, 0, 0)),
                thisWeek);

        assertEquals(1, result.newPatients());
        assertEquals(2, result.returningPatients());
    }

    // ---- Diagnoses ----

    @Test
    void diagnosisTextIsSplitOnCommasSemicolonsAndNewLines() {
        assertEquals(List.of("Gastritis", "GERD", "Viral fever", "Back pain"),
                DashboardDefinitions.diagnosisEntries(" Gastritis,GERD ;\r\nViral   fever\n\n, Back pain ,"));
        assertEquals(List.of(), DashboardDefinitions.diagnosisEntries("  "));
        assertEquals(List.of(), DashboardDefinitions.diagnosisEntries(null));
    }

    @Test
    void topDiagnosesIgnoreCaseAndCountEachEntry() {
        List<DiagnosisCount> top = DashboardDefinitions.topDiagnoses(
                List.of("Gastritis", "gastritis, GERD", "Viral fever"), 5);

        assertEquals(List.of(new DiagnosisCount("Gastritis", 2), new DiagnosisCount("GERD", 1),
                new DiagnosisCount("Viral fever", 1)), top);
    }

    @Test
    void onlyTheTopFiveAreKeptAndARepeatInOneConsultationCountsOnce() {
        List<String> texts = new ArrayList<>();
        for (int i = 0; i < 6; i++) texts.add("URTI");
        texts.addAll(List.of("Fever, fever", "Asthma", "Asthma", "Gout", "Migraine", "Eczema", "Acne"));

        List<DiagnosisCount> top = DashboardDefinitions.topDiagnoses(texts, 5);

        assertEquals(5, top.size());
        assertEquals(new DiagnosisCount("URTI", 6), top.get(0));
        assertEquals(new DiagnosisCount("Asthma", 2), top.get(1));
        assertEquals(new DiagnosisCount("Acne", 1), top.get(2), "ties are listed by name");
        assertTrue(top.contains(new DiagnosisCount("Eczema", 1)));
        assertFalse(top.stream().anyMatch(d -> d.name().equals("Migraine")), "sixth place is dropped");
    }
}
