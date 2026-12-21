package com.anucode.dispensary.services.dashboard;

import com.anucode.dispensary.dtos.dashboard.DashboardDtos.*;
import com.anucode.dispensary.entities.Bill;
import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.repos.DashboardQueries;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.Average;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.BillAmounts;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.NewAndReturning;
import com.anucode.dispensary.services.dashboard.DashboardRows.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardServiceImpl implements DashboardService {

    static final int TOP_DIAGNOSES = 5;
    static final int MAX_PAGE_SIZE = 100;

    private final DashboardQueries queries;
    private final Clock dashboardClock;

    private LocalDateTime now() {
        return LocalDateTime.now(dashboardClock);
    }

    // =====================================================================
    // My day
    // =====================================================================

    @Override
    public DoctorQueueDto doctorQueue(UUID tenantId, UUID doctorId) {
        LocalDateTime now = now();
        LocalDate today = now.toLocalDate();
        List<QueueRow> mine = queries.queueEntries(tenantId, today, today).stream()
                .filter(q -> doctorId.equals(q.doctorId()))
                .toList();

        List<QueueRow> waiting = mine.stream()
                .filter(q -> q.status() == QueueEntry.Status.CHECKED_IN_WAITING)
                .sorted(Comparator.comparing((QueueRow q) -> waitingSince(q))
                        .thenComparing(q -> q.queueNumber() == null ? Integer.MAX_VALUE : q.queueNumber()))
                .toList();
        QueueRow next = waiting.isEmpty() ? null : waiting.get(0);
        Long longestWait = next == null ? null : minutesBetween(waitingSince(next), now);

        QueueRow inProgress = mine.stream()
                .filter(q -> q.status() == QueueEntry.Status.IN_PROGRESS)
                .max(Comparator.comparing(q -> q.inProgressAt() == null ? LocalDateTime.MIN : q.inProgressAt()))
                .orElse(null);

        return new DoctorQueueDto(now, waiting.size(), longestWait,
                next == null ? null : queuePatient(next, minutesBetween(waitingSince(next), now)),
                inProgress == null ? null : queuePatient(inProgress,
                        inProgress.inProgressAt() == null ? 0 : minutesBetween(inProgress.inProgressAt(), now)));
    }

    @Override
    public DoctorActivityDto doctorActivity(UUID tenantId, UUID doctorId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<QueueRow> seen = forDoctor(served(tenantId, ranges.current()), doctorId, QueueRow::doctorId);
        List<QueueRow> seenBefore = forDoctor(served(tenantId, ranges.previous()), doctorId, QueueRow::doctorId);
        return new DoctorActivityDto(periodDto(ranges), seen.size(),
                DashboardDefinitions.compare(seen.size(), seenBefore.size()),
                average(DashboardDefinitions.averageConsultationTime(times(seen))));
    }

    @Override
    public DoctorMoneyDto doctorMoney(UUID tenantId, UUID doctorId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<BillAmounts> bills = amounts(forDoctor(paidBills(tenantId, ranges.current()), doctorId, BillRow::doctorId));
        List<BillAmounts> before = amounts(forDoctor(paidBills(tenantId, ranges.previous()), doctorId, BillRow::doctorId));
        BigDecimal fees = DashboardDefinitions.feesEarned(bills);
        return new DoctorMoneyDto(periodDto(ranges), fees,
                DashboardDefinitions.compare(fees, DashboardDefinitions.feesEarned(before)),
                DashboardDefinitions.discountsGiven(bills), bills.size());
    }

    @Override
    public DoctorUnfinishedDto doctorUnfinished(UUID tenantId, UUID doctorId) {
        LocalDate today = now().toLocalDate();
        // The patient in consultation right now, so their item can say so and open the workspace
        Set<UUID> inConsultationNow = queries.queueEntries(tenantId, today, today).stream()
                .filter(q -> doctorId.equals(q.doctorId()) && q.status() == QueueEntry.Status.IN_PROGRESS)
                .map(QueueRow::patientId)
                .collect(Collectors.toSet());

        Map<UUID, UnfinishedItemDto> byVisit = new LinkedHashMap<>();
        for (ConsultRow c : queries.activeConsultations(tenantId, doctorId)) {
            boolean now = inConsultationNow.contains(c.patientId())
                    && c.visitCreatedAt() != null && c.visitCreatedAt().toLocalDate().equals(today);
            byVisit.put(c.visitId(), new UnfinishedItemDto("CONSULTATION_NOT_COMPLETED", c.visitId(),
                    c.patientId(), c.patientName(), c.visitCreatedAt(), now));
        }
        for (UncalculatedBillRow b : queries.uncalculatedBills(tenantId, doctorId)) {
            // A visit already listed as an unfinished consultation is shown once
            byVisit.putIfAbsent(b.visitId(), new UnfinishedItemDto("BILL_NOT_CALCULATED", b.visitId(),
                    b.patientId(), b.patientName(), b.visitCreatedAt(), false));
        }
        List<UnfinishedItemDto> items = byVisit.values().stream()
                .sorted(Comparator.comparing(i -> i.since() == null ? LocalDateTime.MIN : i.since()))
                .toList();
        return new DoctorUnfinishedDto(items);
    }

    @Override
    public DoctorClinicalDto doctorClinical(UUID tenantId, UUID doctorId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<ConsultRow> completed = forDoctor(
                queries.completedConsultations(tenantId, ranges.current().from(), ranges.current().to()),
                doctorId, ConsultRow::doctorId);
        List<QueueRow> seen = forDoctor(served(tenantId, ranges.current()), doctorId, QueueRow::doctorId);
        NewAndReturning split = newAndReturning(tenantId, seen, ranges.current());
        return new DoctorClinicalDto(periodDto(ranges),
                DashboardDefinitions.topDiagnoses(completed.stream().map(ConsultRow::workingDiagnosis).toList(), TOP_DIAGNOSES),
                completed.size(), distinctPatients(seen).size(), split.newPatients(), split.returningPatients());
    }

    @Override
    public RecordsPageDto<VisitItemDto> doctorVisits(UUID tenantId, UUID doctorId, DashboardPeriod period, int page, int size) {
        PeriodRanges ranges = period.resolve(now());
        List<QueueRow> seen = forDoctor(served(tenantId, ranges.current()), doctorId, QueueRow::doctorId);
        return visitsPage(ranges, seen, page, size);
    }

    @Override
    public RecordsPageDto<BillItemDto> doctorBills(UUID tenantId, UUID doctorId, DashboardPeriod period, int page, int size) {
        PeriodRanges ranges = period.resolve(now());
        return billsPage(ranges, forDoctor(paidBills(tenantId, ranges.current()), doctorId, BillRow::doctorId), page, size);
    }

    // =====================================================================
    // Clinic
    // =====================================================================

    @Override
    public OwnerMoneyDto ownerMoney(UUID tenantId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<BillAmounts> bills = amounts(paidBills(tenantId, ranges.current()));
        List<BillAmounts> before = amounts(paidBills(tenantId, ranges.previous()));
        List<BillRow> unpaid = unpaidBills(tenantId, ranges.current());
        BigDecimal revenue = DashboardDefinitions.revenue(bills);
        return new OwnerMoneyDto(periodDto(ranges), revenue,
                DashboardDefinitions.compare(revenue, DashboardDefinitions.revenue(before)),
                DashboardDefinitions.revenueSplit(bills),
                DashboardDefinitions.discountsGiven(bills), bills.size(),
                DashboardDefinitions.averageBill(revenue, bills.size()),
                DashboardDefinitions.revenue(amounts(unpaid)), unpaid.size());
    }

    @Override
    public RevenueSeriesDto ownerRevenueSeries(UUID tenantId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<BillRow> bills = paidBills(tenantId, ranges.current());
        List<BillRow> before = paidBills(tenantId, ranges.previous());
        Buckets buckets = Buckets.of(ranges);
        Map<Integer, BigDecimal> current = sumByBucket(bills, buckets, ranges.current(), BillRow::createdAt);
        Map<Integer, BigDecimal> previous = sumByBucket(before, buckets, ranges.previous(), BillRow::createdAt);

        List<SeriesPointDto> points = new ArrayList<>();
        for (int i = 0; i < buckets.count(ranges.current()); i++) {
            BigDecimal previousValue = buckets.existsIn(ranges.previous(), i)
                    ? previous.getOrDefault(i, BigDecimal.ZERO) : null;
            points.add(new SeriesPointDto(buckets.date(ranges.current(), i), buckets.hour(i),
                    current.getOrDefault(i, BigDecimal.ZERO), previousValue));
        }
        return new RevenueSeriesDto(periodDto(ranges), buckets.name(), points);
    }

    @Override
    public OwnerFlowDto ownerFlow(UUID tenantId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        DateRange current = ranges.current();
        List<QueueRow> seen = served(tenantId, current);
        List<QueueRow> seenBefore = served(tenantId, ranges.previous());
        NewAndReturning split = newAndReturning(tenantId, seen, current);
        Average waiting = DashboardDefinitions.averageWaitingTime(times(seen));
        Average waitingBefore = DashboardDefinitions.averageWaitingTime(times(seenBefore));

        List<QueueRow> entries = queries.queueEntries(tenantId, current.from().toLocalDate(), current.to().toLocalDate());
        long noShows = entries.stream().filter(q -> isNoShowIn(q, current)).count();

        long[] byHour = new long[24];
        entries.stream().map(QueueRow::checkedInAt).filter(current::contains).forEach(t -> byHour[t.getHour()]++);

        Buckets buckets = Buckets.of(ranges);
        Map<Integer, Long> perBucket = new HashMap<>();
        for (QueueRow q : seen) {
            perBucket.merge(buckets.index(current, q.servedAt()), 1L, Long::sum);
        }
        List<CountPointDto> points = new ArrayList<>();
        for (int i = 0; i < buckets.count(current); i++) {
            points.add(new CountPointDto(buckets.date(current, i), buckets.hour(i), perBucket.getOrDefault(i, 0L)));
        }

        return new OwnerFlowDto(periodDto(ranges), seen.size(),
                DashboardDefinitions.compare(seen.size(), seenBefore.size()),
                split.newPatients(), split.returningPatients(),
                average(waiting), DashboardDefinitions.compare(waiting, waitingBefore), noShows,
                buckets.name(), points, Arrays.stream(byHour).boxed().toList());
    }

    @Override
    public OwnerDoctorsDto ownerDoctors(UUID tenantId, DashboardPeriod period) {
        PeriodRanges ranges = period.resolve(now());
        List<QueueRow> seen = served(tenantId, ranges.current());
        List<BillRow> bills = paidBills(tenantId, ranges.current());

        Map<UUID, String> names = new LinkedHashMap<>();
        seen.forEach(q -> names.putIfAbsent(q.doctorId(), q.doctorName()));
        bills.forEach(b -> names.putIfAbsent(b.doctorId(), b.doctorName()));

        List<DoctorRowDto> rows = names.entrySet().stream()
                .map(e -> doctorRow(e.getKey(), e.getValue(),
                        forDoctor(seen, e.getKey(), QueueRow::doctorId),
                        forDoctor(bills, e.getKey(), BillRow::doctorId)))
                .sorted(Comparator.comparing(DoctorRowDto::revenue).reversed()
                        .thenComparing(DoctorRowDto::doctorName, Comparator.nullsLast(String::compareToIgnoreCase)))
                .toList();
        return new OwnerDoctorsDto(periodDto(ranges), rows, doctorRow(null, "All doctors", seen, bills));
    }

    @Override
    public RecordsPageDto<BillItemDto> ownerBills(UUID tenantId, DashboardPeriod period, boolean paid, int page, int size) {
        PeriodRanges ranges = period.resolve(now());
        List<BillRow> bills = paid ? paidBills(tenantId, ranges.current()) : unpaidBills(tenantId, ranges.current());
        return billsPage(ranges, bills, page, size);
    }

    @Override
    public RecordsPageDto<VisitItemDto> ownerVisits(UUID tenantId, DashboardPeriod period, UUID doctorId, int page, int size) {
        PeriodRanges ranges = period.resolve(now());
        List<QueueRow> seen = served(tenantId, ranges.current());
        if (doctorId != null) {
            seen = forDoctor(seen, doctorId, QueueRow::doctorId);
        }
        return visitsPage(ranges, seen, page, size);
    }

    @Override
    public RecordsPageDto<VisitItemDto> ownerNoShows(UUID tenantId, DashboardPeriod period, int page, int size) {
        PeriodRanges ranges = period.resolve(now());
        DateRange current = ranges.current();
        List<VisitItemDto> items = queries.queueEntries(tenantId, current.from().toLocalDate(), current.to().toLocalDate())
                .stream()
                .filter(q -> isNoShowIn(q, current))
                .sorted(Comparator.comparing(QueueRow::queueDate).reversed()
                        .thenComparing(q -> q.queueNumber() == null ? 0 : q.queueNumber()))
                .map(q -> new VisitItemDto(q.queueId(), q.queueDate().atStartOfDay(), q.patientId(), q.patientName(),
                        q.doctorName(), null, null))
                .toList();
        return page(ranges, items, null, page, size);
    }

    // =====================================================================
    // Helpers
    // =====================================================================

    private List<BillRow> paidBills(UUID tenantId, DateRange range) {
        return queries.billsCreated(tenantId, range.from(), range.to(), List.of(Bill.Status.PAID));
    }

    /** Due bills with an amount: bills not yet calculated (no total) are not money owed yet. */
    private List<BillRow> unpaidBills(UUID tenantId, DateRange range) {
        return queries.billsCreated(tenantId, range.from(), range.to(), List.of(Bill.Status.DUE)).stream()
                .filter(b -> b.grandTotal() != null && b.grandTotal().signum() > 0)
                .toList();
    }

    private List<QueueRow> served(UUID tenantId, DateRange range) {
        return queries.servedBetween(tenantId, range.from(), range.to());
    }

    /** A no-show booked for a day inside the period. */
    private static boolean isNoShowIn(QueueRow q, DateRange range) {
        return q.status() == QueueEntry.Status.NO_SHOW && q.queueDate() != null
                && range.contains(q.queueDate().atStartOfDay());
    }

    private NewAndReturning newAndReturning(UUID tenantId, List<QueueRow> seen, DateRange range) {
        Set<UUID> patients = distinctPatients(seen);
        return DashboardDefinitions.newAndReturning(patients, queries.firstServedAt(tenantId, patients), range);
    }

    private static Set<UUID> distinctPatients(List<QueueRow> rows) {
        return rows.stream().map(QueueRow::patientId).collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private static DoctorRowDto doctorRow(UUID doctorId, String name, List<QueueRow> seen, List<BillRow> bills) {
        List<BillAmounts> amounts = amounts(bills);
        return new DoctorRowDto(doctorId, name, seen.size(),
                DashboardDefinitions.revenue(amounts),
                DashboardDefinitions.feesEarned(amounts),
                DashboardDefinitions.discountsGiven(amounts),
                average(DashboardDefinitions.averageConsultationTime(times(seen))),
                average(DashboardDefinitions.averageWaitingTime(times(seen))));
    }

    private static <T> List<T> forDoctor(List<T> rows, UUID doctorId, Function<T, UUID> doctorOf) {
        return rows.stream().filter(r -> doctorId.equals(doctorOf.apply(r))).toList();
    }

    private static List<BillAmounts> amounts(List<BillRow> bills) {
        return bills.stream().map(BillRow::amounts).toList();
    }

    private static List<DashboardDefinitions.QueueTimes> times(List<QueueRow> rows) {
        return rows.stream().map(QueueRow::times).toList();
    }

    private static AverageDto average(Average average) {
        return new AverageDto(average.minutes(), average.count());
    }

    private static LocalDateTime waitingSince(QueueRow q) {
        return q.checkedInAt() != null ? q.checkedInAt() : q.createdAt();
    }

    private static long minutesBetween(LocalDateTime from, LocalDateTime to) {
        if (from == null || to == null || to.isBefore(from)) {
            return 0;
        }
        return Duration.between(from, to).toMinutes();
    }

    private static QueuePatientDto queuePatient(QueueRow q, long minutes) {
        return new QueuePatientDto(q.queueId(), q.queueNumber(), q.patientId(), q.patientName(), minutes);
    }

    private static PeriodDto periodDto(PeriodRanges r) {
        return new PeriodDto(r.period().name(), r.current().from(), r.current().to(),
                r.previous().from(), r.previous().to(), r.runsToNow(), r.runsToNow() ? r.current().to() : null);
    }

    private static Map<Integer, BigDecimal> sumByBucket(List<BillRow> bills, Buckets buckets, DateRange range,
                                                           Function<BillRow, LocalDateTime> time) {
        Map<Integer, BigDecimal> sums = new HashMap<>();
        for (BillRow b : bills) {
            BigDecimal amount = b.grandTotal() == null ? BigDecimal.ZERO : b.grandTotal();
            sums.merge(buckets.index(range, time.apply(b)), amount, BigDecimal::add);
        }
        return sums;
    }

    private RecordsPageDto<BillItemDto> billsPage(PeriodRanges ranges, List<BillRow> bills, int page, int size) {
        List<BillItemDto> items = bills.stream()
                .sorted(Comparator.comparing(BillRow::createdAt).reversed())
                .map(b -> new BillItemDto(b.billId(), b.createdAt(), b.patientId(), b.patientName(), b.doctorName(),
                        b.grandTotal() == null ? BigDecimal.ZERO : b.grandTotal()))
                .toList();
        return page(ranges, items, DashboardDefinitions.revenue(amounts(bills)), page, size);
    }

    private RecordsPageDto<VisitItemDto> visitsPage(PeriodRanges ranges, List<QueueRow> seen, int page, int size) {
        List<VisitItemDto> items = seen.stream()
                .sorted(Comparator.comparing(QueueRow::servedAt).reversed())
                .map(q -> new VisitItemDto(q.queueId(), q.servedAt(), q.patientId(), q.patientName(), q.doctorName(),
                        validMinutes(q.checkedInAt(), q.inProgressAt()), validMinutes(q.inProgressAt(), q.servedAt())))
                .toList();
        return page(ranges, items, null, page, size);
    }

    private static Long validMinutes(LocalDateTime from, LocalDateTime to) {
        if (from == null || to == null || to.isBefore(from)) {
            return null;
        }
        return Duration.between(from, to).toMinutes();
    }

    private static <T> RecordsPageDto<T> page(PeriodRanges ranges, List<T> all, BigDecimal sum, int page, int size) {
        int safeSize = Math.max(1, Math.min(size, MAX_PAGE_SIZE));
        int safePage = Math.max(0, page);
        int from = Math.min(all.size(), safePage * safeSize);
        int to = Math.min(all.size(), from + safeSize);
        return new RecordsPageDto<>(periodDto(ranges), all.size(), sum, safePage, safeSize, all.subList(from, to));
    }

    /** Chart buckets: hours of the day for Today, days otherwise. Index 0 is the first hour or day of the range. */
    record Buckets(boolean hourly) {

        static Buckets of(PeriodRanges ranges) {
            return new Buckets(ranges.period() == DashboardPeriod.TODAY);
        }

        String name() {
            return hourly ? "HOUR" : "DAY";
        }

        /** Number of buckets in the range, up to and including the one that holds its last moment. */
        int count(DateRange range) {
            if (!range.to().isAfter(range.from())) {
                return 0;
            }
            return index(range, range.to().minusNanos(1)) + 1;
        }

        int index(DateRange range, LocalDateTime time) {
            if (hourly) {
                return (int) Duration.between(range.from(), time).toHours();
            }
            return (int) java.time.temporal.ChronoUnit.DAYS.between(range.from().toLocalDate(), time.toLocalDate());
        }

        /** True when the range has a bucket with this index (a 30-day month has no 31st day). */
        boolean existsIn(DateRange range, int index) {
            return index < count(range);
        }

        LocalDate date(DateRange range, int index) {
            return hourly ? range.from().toLocalDate() : range.from().toLocalDate().plusDays(index);
        }

        Integer hour(int index) {
            return hourly ? index : null;
        }
    }
}
