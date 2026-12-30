package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.VisitBookingResponseDto;

import java.util.UUID;

/** Books a patient: creates the queue entry and the visit together, linked, in one transaction. */
public interface VisitBookingService {

    VisitBookingResponseDto book(UUID tenantId, UUID currentUserId, UUID patientId, UUID doctorId);
}
