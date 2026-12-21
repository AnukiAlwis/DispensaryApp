package com.anucode.dispensary.dtos.dashboard;

import com.anucode.dispensary.services.dashboard.DashboardDefinitions.Comparison;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.DiagnosisCount;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions.RevenueSplit;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Responses of the dashboard endpoints. Every period-based response carries {@link PeriodDto}, so the
 * screen builds its date labels ("Mon 15 – Sun 21 Dec", "vs 1–15 Nov") from what was calculated.
 */
public final class DashboardDtos {

    private DashboardDtos() {}

    /** The dates covered, [from, to), and the dates compared with, [previousFrom, previousTo). */
    public record PeriodDto(String period, LocalDateTime from, LocalDateTime to,
                            LocalDateTime previousFrom, LocalDateTime previousTo,
                            boolean runsToNow, LocalDateTime now) {
    }

    /** An average in minutes and the number of records it is based on; minutes is null when count is 0. */
    public record AverageDto(Double minutes, int count) {
    }

    // ---- My day ----

    public record QueuePatientDto(UUID queueId, Integer queueNumber, UUID patientId, String patientName, long minutes) {
    }

    /**
     * The doctor's queue right now. {@code next} is the patient who checked in earliest; {@code minutes}
     * is how long they have waited. {@code inConsultation.minutes} is how long the consultation has run.
     */
    public record DoctorQueueDto(LocalDateTime now, int waiting, Long longestWaitMinutes,
                                 QueuePatientDto next, QueuePatientDto inConsultation) {
    }

    public record DoctorActivityDto(PeriodDto period, long patientsSeen, Comparison patientsSeenChange,
                                    AverageDto consultation) {
    }

    public record DoctorMoneyDto(PeriodDto period, BigDecimal feesEarned, Comparison feesEarnedChange,
                                 BigDecimal discountsGiven, int paidBills) {
    }

    /**
     * kind is CONSULTATION_NOT_COMPLETED or BILL_NOT_CALCULATED. since is when the visit was opened.
     * inConsultationNow is true for the consultation that is in progress in today's queue.
     */
    public record UnfinishedItemDto(String kind, UUID visitId, UUID patientId, String patientName,
                                    LocalDateTime since, boolean inConsultationNow) {
    }

    public record DoctorUnfinishedDto(List<UnfinishedItemDto> items) {
    }

    public record DoctorClinicalDto(PeriodDto period, List<DiagnosisCount> topDiagnoses, int completedConsultations,
                                    int patientsSeen, int newPatients, int returningPatients) {
    }

    // ---- Clinic ----

    public record OwnerMoneyDto(PeriodDto period, BigDecimal revenue, Comparison revenueChange, RevenueSplit split,
                                BigDecimal discountsGiven, int paidBills, BigDecimal averageBill,
                                BigDecimal unpaidTotal, int unpaidBills) {
    }

    /** One point of a chart: a day (date set) or an hour of today (hour set). previous is null where the
     *  compared period has no matching day (for example the 31st against a 30-day month). */
    public record SeriesPointDto(LocalDate date, Integer hour, BigDecimal current, BigDecimal previous) {
    }

    /** bucket is HOUR (Today) or DAY. */
    public record RevenueSeriesDto(PeriodDto period, String bucket, List<SeriesPointDto> points) {
    }

    public record CountPointDto(LocalDate date, Integer hour, long count) {
    }

    /** checkInsByHour has 24 entries: check-ins in the period by hour of day (0 = 00:00–01:00). */
    public record OwnerFlowDto(PeriodDto period, long patientsSeen, Comparison patientsSeenChange,
                               int newPatients, int returningPatients,
                               AverageDto waiting, Comparison waitingChange, long noShows,
                               String bucket, List<CountPointDto> patientsPerBucket, List<Long> checkInsByHour) {
    }

    public record DoctorRowDto(UUID doctorId, String doctorName, long patientsSeen, BigDecimal revenue,
                               BigDecimal doctorFees, BigDecimal discounts, AverageDto consultation, AverageDto waiting) {
    }

    /** Rows sorted by revenue, highest first. totals averages are across all patients, not of the rows. */
    public record OwnerDoctorsDto(PeriodDto period, List<DoctorRowDto> rows, DoctorRowDto totals) {
    }

    // ---- Records behind a number ----

    public record BillItemDto(UUID billId, LocalDateTime date, UUID patientId, String patientName,
                              String doctorName, BigDecimal total) {
    }

    public record VisitItemDto(UUID queueId, LocalDateTime date, UUID patientId, String patientName,
                               String doctorName, Long waitingMinutes, Long consultationMinutes) {
    }

    /** One page of records, newest first. total and sum cover all records, not just this page. */
    public record RecordsPageDto<T>(PeriodDto period, int total, BigDecimal sum, int page, int size, List<T> items) {
    }
}
