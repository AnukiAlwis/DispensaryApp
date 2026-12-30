package com.anucode.dispensary.config;

import com.anucode.dispensary.services.VisitConsultationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Daily purge of ABANDONED consultation drafts older than the retention period.
 * ACTIVE and COMPLETED drafts are never deleted automatically.
 */
@Slf4j
@Configuration
@EnableScheduling
@RequiredArgsConstructor
public class ConsultationDraftPurgeJob {

    private final VisitConsultationService consultationService;

    @Value("${app.consultation.abandoned-retention-days:90}")
    private int retentionDays;

    @Scheduled(cron = "0 30 3 * * *")
    public void purge() {
        int removed = consultationService.purgeAbandonedOlderThanDays(retentionDays);
        if (removed > 0) {
            log.info("Purged {} abandoned consultation drafts older than {} days", removed, retentionDays);
        }
    }
}
