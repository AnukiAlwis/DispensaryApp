package com.anucode.dispensary.services.dashboard;

import com.anucode.dispensary.entities.Bill;
import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.entities.VisitConsultation;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** The small read-only rows the dashboard queries return; figures are worked out from these in Java. */
public final class DashboardRows {

    private DashboardRows() {}

    private static String name(String first, String last) {
        String full = ((first == null ? "" : first) + " " + (last == null ? "" : last)).trim();
        return full.isEmpty() ? "Unknown patient" : full;
    }

    public record BillRow(UUID billId, LocalDateTime createdAt, Bill.Status status,
                          BigDecimal grandTotal,
                          BigDecimal doctorFee, BigDecimal doctorFeeFinal,
                          BigDecimal medicineTotal, BigDecimal medicineTotalFinal,
                          BigDecimal treatmentTotal, BigDecimal treatmentTotalFinal,
                          UUID doctorId, String doctorName,
                          UUID patientId, String patientFirstName, String patientLastName) {

        public DashboardDefinitions.BillAmounts amounts() {
            return new DashboardDefinitions.BillAmounts(grandTotal, doctorFee, doctorFeeFinal,
                    medicineTotal, medicineTotalFinal, treatmentTotal, treatmentTotalFinal);
        }

        public String patientName() {
            return name(patientFirstName, patientLastName);
        }
    }

    public record QueueRow(UUID queueId, Integer queueNumber, LocalDate queueDate, QueueEntry.Status status,
                           LocalDateTime createdAt, LocalDateTime checkedInAt,
                           LocalDateTime inProgressAt, LocalDateTime servedAt,
                           UUID doctorId, String doctorName,
                           UUID patientId, String patientFirstName, String patientLastName) {

        public DashboardDefinitions.QueueTimes times() {
            return new DashboardDefinitions.QueueTimes(checkedInAt, inProgressAt, servedAt);
        }

        public String patientName() {
            return name(patientFirstName, patientLastName);
        }
    }

    public record ConsultRow(UUID consultationId, VisitConsultation.Status status, String workingDiagnosis,
                             UUID visitId, LocalDateTime visitCreatedAt, LocalDateTime updatedAt,
                             UUID doctorId, UUID patientId, String patientFirstName, String patientLastName) {

        public String patientName() {
            return name(patientFirstName, patientLastName);
        }
    }

    /** A bill with prescription items that was never calculated. */
    public record UncalculatedBillRow(UUID billId, UUID visitId, LocalDateTime visitCreatedAt, UUID doctorId,
                                      UUID patientId, String patientFirstName, String patientLastName) {

        public String patientName() {
            return name(patientFirstName, patientLastName);
        }
    }
}
