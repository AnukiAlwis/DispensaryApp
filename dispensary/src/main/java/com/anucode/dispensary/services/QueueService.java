package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.QueueResponseDto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface QueueService {

    QueueResponseDto checkIn(UUID tenantId, UUID currentUserId, UUID queueId);

    /** Starts the consultation and gets or creates the visit's prescription and bill; safe to repeat. */
    QueueResponseDto startConsultation(UUID tenantId, UUID currentUserId, UUID queueId);

    QueueResponseDto serve(UUID tenantId, UUID currentUserId, UUID queueId);

    QueueResponseDto markNoShow(UUID tenantId, UUID currentUserId, UUID queueId);

    QueueResponseDto remove(UUID tenantId, UUID currentUserId, UUID queueId);

    List<QueueResponseDto> getDoctorQueue(UUID tenantId, UUID doctorId);

    QueueResponseDto getQueueById(UUID tenantId, UUID queueId);

    List<QueueResponseDto> searchQueueByPatientNameOrPhone(UUID tenantId, LocalDate queueDate, String searchTerm);
}
