package com.anucode.dispensary.repos;

import com.anucode.dispensary.entities.Bill;
import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitConsultation;
import com.anucode.dispensary.services.dashboard.DashboardRows.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Read-only queries behind the dashboards. Every query is limited to one clinic (tenant). They return
 * narrow rows; the figures are worked out in {@code DashboardServiceImpl} with DashboardDefinitions.
 */
@Repository
public class DashboardQueries {

    private static final String ROWS = "com.anucode.dispensary.services.dashboard.DashboardRows$";

    @PersistenceContext
    private EntityManager em;

    /** Bills created in [from, to) with one of the given statuses. */
    public List<BillRow> billsCreated(UUID tenantId, LocalDateTime from, LocalDateTime to, Collection<Bill.Status> statuses) {
        return em.createQuery("SELECT new " + ROWS + "BillRow(b.id, b.createdAt, b.status, b.grandTotal, "
                        + "b.doctorFee, b.doctorFeeFinal, b.medicineTotal, b.medicineTotalFinal, "
                        + "b.treatmentTotal, b.treatmentTotalFinal, d.id, d.fullName, p.id, p.firstName, p.lastName) "
                        + "FROM Bill b JOIN b.prescription pr JOIN pr.doctor d JOIN b.patient p "
                        + "WHERE b.tenant.id = :tenantId AND b.createdAt >= :from AND b.createdAt < :to "
                        + "AND b.status IN :statuses ORDER BY b.createdAt DESC", BillRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("from", from)
                .setParameter("to", to)
                .setParameter("statuses", statuses)
                .getResultList();
    }

    /** Queue entries whose queue date falls on the days from {@code fromDate} to {@code toDate}, both included. */
    public List<QueueRow> queueEntries(UUID tenantId, LocalDate fromDate, LocalDate toDate) {
        return em.createQuery("SELECT new " + ROWS + "QueueRow(q.id, q.queueNumber, q.queueDate, q.status, "
                        + "q.createdAt, q.checkedInAt, q.inProgressAt, q.servedAt, d.id, d.fullName, "
                        + "p.id, p.firstName, p.lastName) "
                        + "FROM QueueEntry q JOIN q.doctor d JOIN q.patient p "
                        + "WHERE q.tenant.id = :tenantId AND q.queueDate >= :fromDate AND q.queueDate <= :toDate",
                        QueueRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("fromDate", fromDate)
                .setParameter("toDate", toDate)
                .getResultList();
    }

    /** Entries served in [from, to), whatever their queue date. */
    public List<QueueRow> servedBetween(UUID tenantId, LocalDateTime from, LocalDateTime to) {
        return em.createQuery("SELECT new " + ROWS + "QueueRow(q.id, q.queueNumber, q.queueDate, q.status, "
                        + "q.createdAt, q.checkedInAt, q.inProgressAt, q.servedAt, d.id, d.fullName, "
                        + "p.id, p.firstName, p.lastName) "
                        + "FROM QueueEntry q JOIN q.doctor d JOIN q.patient p "
                        + "WHERE q.tenant.id = :tenantId AND q.status = :served "
                        + "AND q.servedAt >= :from AND q.servedAt < :to ORDER BY q.servedAt DESC",
                        QueueRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("served", QueueEntry.Status.SERVED)
                .setParameter("from", from)
                .setParameter("to", to)
                .getResultList();
    }

    /** Each patient's first served visit at this clinic. */
    public Map<UUID, LocalDateTime> firstServedAt(UUID tenantId, Collection<UUID> patientIds) {
        if (patientIds.isEmpty()) {
            return Map.of();
        }
        List<Object[]> rows = em.createQuery("SELECT q.patient.id, MIN(q.servedAt) FROM QueueEntry q "
                        + "WHERE q.tenant.id = :tenantId AND q.status = :served AND q.servedAt IS NOT NULL "
                        + "AND q.patient.id IN :patientIds GROUP BY q.patient.id", Object[].class)
                .setParameter("tenantId", tenantId)
                .setParameter("served", QueueEntry.Status.SERVED)
                .setParameter("patientIds", new HashSet<>(patientIds))
                .getResultList();
        Map<UUID, LocalDateTime> result = new HashMap<>();
        for (Object[] row : rows) {
            result.put((UUID) row[0], (LocalDateTime) row[1]);
        }
        return result;
    }

    /** Completed consultations of visits created in [from, to). */
    public List<ConsultRow> completedConsultations(UUID tenantId, LocalDateTime from, LocalDateTime to) {
        return em.createQuery(consultSelect()
                        + "WHERE c.tenant.id = :tenantId AND c.status = :status "
                        + "AND v.createdAt >= :from AND v.createdAt < :to", ConsultRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("status", VisitConsultation.Status.COMPLETED)
                .setParameter("from", from)
                .setParameter("to", to)
                .getResultList();
    }

    /** The doctor's consultations that were started and are not completed, on visits that were not cancelled. */
    public List<ConsultRow> activeConsultations(UUID tenantId, UUID doctorId) {
        return em.createQuery(consultSelect()
                        + "WHERE c.tenant.id = :tenantId AND c.status = :status AND d.id = :doctorId "
                        + "AND v.status <> :cancelled ORDER BY v.createdAt", ConsultRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("status", VisitConsultation.Status.ACTIVE)
                .setParameter("doctorId", doctorId)
                .setParameter("cancelled", Visit.Status.CANCELLED)
                .getResultList();
    }

    /** The doctor's visits whose own queue entry is in progress right now. */
    public java.util.Set<UUID> visitsInConsultation(UUID tenantId, UUID doctorId) {
        return new java.util.HashSet<>(em.createQuery("SELECT v.id FROM Visit v JOIN v.queueEntry q "
                        + "WHERE v.tenant.id = :tenantId AND v.doctor.id = :doctorId AND q.status = :inProgress",
                        UUID.class)
                .setParameter("tenantId", tenantId)
                .setParameter("doctorId", doctorId)
                .setParameter("inProgress", QueueEntry.Status.IN_PROGRESS)
                .getResultList());
    }

    /** The doctor's due bills that have prescription items but were never calculated. */
    public List<UncalculatedBillRow> uncalculatedBills(UUID tenantId, UUID doctorId) {
        return em.createQuery("SELECT new " + ROWS + "UncalculatedBillRow(b.id, v.id, v.createdAt, d.id, "
                        + "p.id, p.firstName, p.lastName) "
                        + "FROM Bill b JOIN b.prescription pr JOIN pr.visit v JOIN pr.doctor d JOIN b.patient p "
                        + "WHERE b.tenant.id = :tenantId AND d.id = :doctorId AND b.status = :due "
                        + "AND b.calculatedAt IS NULL AND v.status <> :cancelled "
                        + "AND EXISTS (SELECT 1 FROM PrescriptionItem i WHERE i.prescription = pr) "
                        + "ORDER BY v.createdAt", UncalculatedBillRow.class)
                .setParameter("tenantId", tenantId)
                .setParameter("doctorId", doctorId)
                .setParameter("due", Bill.Status.DUE)
                .setParameter("cancelled", Visit.Status.CANCELLED)
                .getResultList();
    }

    private static String consultSelect() {
        return "SELECT new " + ROWS + "ConsultRow(c.id, c.status, c.workingDiagnosis, v.id, v.createdAt, "
                + "c.updatedAt, d.id, p.id, p.firstName, p.lastName) "
                + "FROM VisitConsultation c JOIN c.visit v JOIN v.doctor d JOIN v.patient p ";
    }
}
