package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

/** Result of booking a patient: the new visit and the queue entry it is linked to. */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class VisitBookingResponseDto {
    private UUID visitId;
    private UUID queueId;
    private Integer queueNumber;
}
