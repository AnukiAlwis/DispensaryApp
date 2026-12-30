package com.anucode.dispensary.config;

import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.entities.Visit;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Runs on every startup (there is no migration tool), and is safe to repeat:
 * 1. drops the old unique rule on queue_entry (patient, doctor, day, status), which blocked a second
 *    served / no-show / removed entry for the same patient, doctor and day;
 * 2. links visits made before the visit-queue link existed, only when the match is certain.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class VisitQueueBackfill implements CommandLineRunner {

    private static final Set<String> OLD_RULE_COLUMNS = Set.of("PATIENT_ID", "DOCTOR_ID", "QUEUE_DATE", "STATUS");

    private final JdbcTemplate jdbc;
    private final EntityManager em;
    private final TransactionTemplate transactionTemplate;

    @Override
    public void run(String... args) {
        dropOldQueueUniqueRule();
        Result result = linkUnlinkedVisits();
        log.info("Visit-queue backfill: {} visit(s) linked, {} left unlinked (no single clear match)",
                result.linked(), result.skipped());
    }

    /** Drops the unique constraint on queue_entry (patient_id, doctor_id, queue_date, status) if it still exists. */
    public void dropOldQueueUniqueRule() {
        try {
            List<String> names = jdbc.queryForList(
                    "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS "
                            + "WHERE UPPER(TABLE_NAME) = 'QUEUE_ENTRY' AND CONSTRAINT_TYPE = 'UNIQUE'",
                    String.class);
            for (String name : names) {
                Set<String> columns = jdbc.queryForList(
                                "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE "
                                        + "WHERE UPPER(TABLE_NAME) = 'QUEUE_ENTRY' AND CONSTRAINT_NAME = ?",
                                String.class, name)
                        .stream().map(c -> c.toUpperCase(Locale.ROOT)).collect(Collectors.toSet());
                if (columns.equals(OLD_RULE_COLUMNS)) {
                    jdbc.execute("ALTER TABLE QUEUE_ENTRY DROP CONSTRAINT \"" + name.replace("\"", "") + "\"");
                    log.info("Dropped old queue unique rule {}", name);
                }
            }
        } catch (RuntimeException e) {
            // Never block startup over this; the rule only matters for a second same-day visit
            log.warn("Could not check or drop the old queue unique rule: {}", e.getMessage());
        }
    }

    /**
     * Links each unlinked visit to an unlinked queue entry of the same clinic, patient, doctor and day,
     * only when exactly one visit and exactly one queue entry share that key. Everything else stays unlinked.
     */
    public Result linkUnlinkedVisits() {
        return transactionTemplate.execute(status -> {
            List<Visit> visits = em.createQuery(
                    "SELECT v FROM Visit v WHERE v.queueEntry IS NULL", Visit.class).getResultList();
            if (visits.isEmpty()) {
                return new Result(0, 0);
            }

            Set<UUID> linkedEntryIds = new HashSet<>(em.createQuery(
                    "SELECT v.queueEntry.id FROM Visit v WHERE v.queueEntry IS NOT NULL", UUID.class).getResultList());
            Map<String, List<QueueEntry>> entriesByKey = em.createQuery("SELECT q FROM QueueEntry q", QueueEntry.class)
                    .getResultList().stream()
                    .filter(q -> !linkedEntryIds.contains(q.getId()))
                    .collect(Collectors.groupingBy(VisitQueueBackfill::key));
            Map<String, List<Visit>> visitsByKey = visits.stream()
                    .filter(v -> v.getVisitTime() != null)
                    .collect(Collectors.groupingBy(VisitQueueBackfill::key));

            int linked = 0;
            for (Map.Entry<String, List<Visit>> group : visitsByKey.entrySet()) {
                List<QueueEntry> entries = entriesByKey.getOrDefault(group.getKey(), List.of());
                if (group.getValue().size() == 1 && entries.size() == 1) {
                    group.getValue().get(0).setQueueEntry(entries.get(0));
                    linked++;
                }
            }
            return new Result(linked, visits.size() - linked);
        });
    }

    private static String key(Visit v) {
        return v.getTenant().getId() + "|" + v.getPatient().getId() + "|" + v.getDoctor().getId()
                + "|" + v.getVisitTime().toLocalDate();
    }

    private static String key(QueueEntry q) {
        return q.getTenant().getId() + "|" + q.getPatient().getId() + "|" + q.getDoctor().getId()
                + "|" + q.getQueueDate();
    }

    public record Result(int linked, int skipped) {}
}
