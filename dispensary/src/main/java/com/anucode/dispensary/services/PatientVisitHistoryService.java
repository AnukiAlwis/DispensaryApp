package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.VisitHistoryItemDto;

import java.util.UUID;

public interface PatientVisitHistoryService {

    /**
     * A patient's completed visits, newest first, across all doctors in the tenant, with their
     * clinical detail. In-progress and cancelled visits are not part of the history.
     */
    VisitHistoryItemDto.PageDto getVisitHistory(UUID tenantId, UUID patientId, int page, int size);
}
