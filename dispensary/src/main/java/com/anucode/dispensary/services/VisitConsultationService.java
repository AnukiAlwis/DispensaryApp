package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.VisitConsultationDto;
import com.anucode.dispensary.dtos.VisitConsultationUpdateDto;

import java.util.UUID;

public interface VisitConsultationService {

    /** Returns the saved draft, or an empty draft (version 0) if none exists yet. */
    VisitConsultationDto get(UUID tenantId, UUID visitId);

    /** Applies only the provided fields. Rejects stale versions, non-open visits and non-active drafts. */
    VisitConsultationDto update(UUID tenantId, UUID currentUserId, UUID visitId, VisitConsultationUpdateDto dto);

    /**
     * Completes the consultation from the saved draft: writes the summary visit note,
     * applies discounts to the bill, marks the draft COMPLETED and closes the visit.
     */
    VisitConsultationDto complete(UUID tenantId, UUID currentUserId, UUID visitId);

    /** Marks the draft (if any) ABANDONED. Called when a visit is cancelled. No data is deleted. */
    void markAbandoned(UUID visitId);

    /** Deletes ABANDONED drafts older than the retention period. Returns the number removed. */
    int purgeAbandonedOlderThanDays(int retentionDays);
}
