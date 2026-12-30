package com.anucode.dispensary.services.dashboard;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;

/**
 * The dashboard figures, defined in one place. The info icons on the screen describe these same rules
 * in plain words (frontend {@code features/dashboard/definitions.ts}), so change both together.
 * <ul>
 *   <li>Revenue: grand total of paid bills, dated by when the bill was created.</li>
 *   <li>Revenue split: doctor fees, medicine and treatments after their discounts; adds up to revenue.</li>
 *   <li>Discounts given: doctor fee, medicine and treatment discounts on those bills.</li>
 *   <li>Average bill: revenue divided by the number of paid bills.</li>
 *   <li>Waiting time: check-in to start of consultation. Consultation time: start of consultation to
 *       served. Entries missing either time, or with the times the wrong way round, are left out.</li>
 *   <li>New patient: first served visit at this clinic falls in the period; everyone else is returning.</li>
 * </ul>
 */
public final class DashboardDefinitions {

    private DashboardDefinitions() {}

    /** The amounts of one paid bill. Missing amounts count as zero. */
    public record BillAmounts(BigDecimal grandTotal,
                              BigDecimal doctorFee, BigDecimal doctorFeeFinal,
                              BigDecimal medicineTotal, BigDecimal medicineTotalFinal,
                              BigDecimal treatmentTotal, BigDecimal treatmentTotalFinal) {
    }

    public record RevenueSplit(BigDecimal doctorFees, BigDecimal medicine, BigDecimal treatments) {
        public BigDecimal total() {
            return doctorFees.add(medicine).add(treatments);
        }
    }

    /** The queue times of one patient visit. */
    public record QueueTimes(LocalDateTime checkedInAt, LocalDateTime inProgressAt, LocalDateTime servedAt) {
    }

    /**
     * An average in minutes and how many records it is based on, so the screen can say
     * "average of 42 patients". {@code minutes} is null when there are no records.
     */
    public record Average(Double minutes, int count) {
    }

    public enum Change { UP, DOWN, SAME, NEW, NONE }

    /**
     * How a figure compares with the previous period. {@code percent} is the whole-number change and
     * is null for NEW (the previous value was zero) and NONE (both zero, so nothing is shown).
     * {@code difference} is current minus previous, used for "▼ 3 min".
     */
    public record Comparison(Change change, Integer percent, BigDecimal difference) {
    }

    public record DiagnosisCount(String name, int count) {
    }

    public record NewAndReturning(int newPatients, int returningPatients) {
    }

    // ---- Money ----

    public static BigDecimal revenue(Collection<BillAmounts> paidBills) {
        return sum(paidBills, BillAmounts::grandTotal);
    }

    public static RevenueSplit revenueSplit(Collection<BillAmounts> paidBills) {
        return new RevenueSplit(
                sum(paidBills, BillAmounts::doctorFeeFinal),
                sum(paidBills, BillAmounts::medicineTotalFinal),
                sum(paidBills, BillAmounts::treatmentTotalFinal));
    }

    public static BigDecimal discountsGiven(Collection<BillAmounts> paidBills) {
        BigDecimal total = BigDecimal.ZERO;
        for (BillAmounts bill : paidBills) {
            total = total
                    .add(discount(bill.doctorFee(), bill.doctorFeeFinal()))
                    .add(discount(bill.medicineTotal(), bill.medicineTotalFinal()))
                    .add(discount(bill.treatmentTotal(), bill.treatmentTotalFinal()));
        }
        return total;
    }

    /** Doctor fee after its discount: what the doctor earned from these bills. */
    public static BigDecimal feesEarned(Collection<BillAmounts> paidBills) {
        return sum(paidBills, BillAmounts::doctorFeeFinal);
    }

    /** Revenue divided by the number of paid bills, to the cent; null when there are no bills. */
    public static BigDecimal averageBill(BigDecimal revenue, int paidBillCount) {
        if (paidBillCount <= 0) {
            return null;
        }
        return orZero(revenue).divide(BigDecimal.valueOf(paidBillCount), 2, RoundingMode.HALF_UP);
    }

    // ---- Time ----

    public static Average averageWaitingTime(Collection<QueueTimes> visits) {
        return averageMinutes(visits, QueueTimes::checkedInAt, QueueTimes::inProgressAt);
    }

    public static Average averageConsultationTime(Collection<QueueTimes> visits) {
        return averageMinutes(visits, QueueTimes::inProgressAt, QueueTimes::servedAt);
    }

    private static Average averageMinutes(Collection<QueueTimes> visits,
                                          Function<QueueTimes, LocalDateTime> start,
                                          Function<QueueTimes, LocalDateTime> end) {
        long totalSeconds = 0;
        int count = 0;
        for (QueueTimes visit : visits) {
            LocalDateTime from = start.apply(visit);
            LocalDateTime to = end.apply(visit);
            if (from == null || to == null || to.isBefore(from)) {
                continue;
            }
            totalSeconds += Duration.between(from, to).toSeconds();
            count++;
        }
        return new Average(count == 0 ? null : totalSeconds / 60.0 / count, count);
    }

    // ---- Comparison ----

    public static Comparison compare(BigDecimal current, BigDecimal previous) {
        BigDecimal now = orZero(current);
        BigDecimal before = orZero(previous);
        BigDecimal difference = now.subtract(before);
        if (before.signum() == 0) {
            return now.signum() == 0
                    ? new Comparison(Change.NONE, null, BigDecimal.ZERO)
                    : new Comparison(Change.NEW, null, difference);
        }
        int percent = difference.multiply(BigDecimal.valueOf(100))
                .divide(before.abs(), 0, RoundingMode.HALF_UP)
                .intValueExact();
        Change change = difference.signum() > 0 ? Change.UP : difference.signum() < 0 ? Change.DOWN : Change.SAME;
        return new Comparison(change, percent, difference);
    }

    public static Comparison compare(long current, long previous) {
        return compare(BigDecimal.valueOf(current), BigDecimal.valueOf(previous));
    }

    /** Compares two averages; when either period has no records there is nothing fair to compare. */
    public static Comparison compare(Average current, Average previous) {
        if (current.minutes() == null || previous.minutes() == null) {
            return new Comparison(Change.NONE, null, BigDecimal.ZERO);
        }
        return compare(BigDecimal.valueOf(current.minutes()), BigDecimal.valueOf(previous.minutes()));
    }

    // ---- Patients ----

    /**
     * Splits patients seen in the period into new (their first served visit at this clinic is in the
     * period) and returning. A patient with no known first visit is counted as new.
     */
    public static NewAndReturning newAndReturning(Collection<UUID> patientsSeen,
                                                  Map<UUID, LocalDateTime> firstServedAt,
                                                  DateRange period) {
        int newPatients = 0;
        int returning = 0;
        for (UUID patientId : new LinkedHashSet<>(patientsSeen)) {
            LocalDateTime first = firstServedAt.get(patientId);
            if (first == null || !first.isBefore(period.from())) {
                newPatients++;
            } else {
                returning++;
            }
        }
        return new NewAndReturning(newPatients, returning);
    }

    // ---- Diagnoses ----

    /** The entries of one working-diagnosis text: split on commas, semicolons and new lines, trimmed. */
    public static List<String> diagnosisEntries(String text) {
        if (text == null || text.isBlank()) {
            return List.of();
        }
        List<String> entries = new ArrayList<>();
        for (String part : text.split("[,;\\r\\n]+")) {
            String entry = part.trim().replaceAll("\\s+", " ");
            if (!entry.isEmpty()) {
                entries.add(entry);
            }
        }
        return entries;
    }

    /**
     * The most recorded diagnoses, most first (ties by name). Spelling is matched without regard to
     * case; the first spelling seen is the one shown. An entry repeated in one text counts once.
     */
    public static List<DiagnosisCount> topDiagnoses(Collection<String> diagnosisTexts, int limit) {
        Map<String, String> shownName = new LinkedHashMap<>();
        Map<String, Integer> counts = new HashMap<>();
        for (String text : diagnosisTexts) {
            Set<String> inThisText = new HashSet<>();
            for (String entry : diagnosisEntries(text)) {
                String key = entry.toLowerCase(Locale.ROOT);
                if (inThisText.add(key)) {
                    shownName.putIfAbsent(key, entry);
                    counts.merge(key, 1, Integer::sum);
                }
            }
        }
        return counts.entrySet().stream()
                .map(e -> new DiagnosisCount(shownName.get(e.getKey()), e.getValue()))
                .sorted(Comparator.comparingInt(DiagnosisCount::count).reversed()
                        .thenComparing(d -> d.name().toLowerCase(Locale.ROOT)))
                .limit(limit)
                .toList();
    }

    // ---- Helpers ----

    private static BigDecimal discount(BigDecimal before, BigDecimal after) {
        BigDecimal taken = orZero(before).subtract(orZero(after));
        return taken.signum() > 0 ? taken : BigDecimal.ZERO;
    }

    private static BigDecimal sum(Collection<BillAmounts> bills, Function<BillAmounts, BigDecimal> amount) {
        return bills.stream().map(amount).map(DashboardDefinitions::orZero).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
}
