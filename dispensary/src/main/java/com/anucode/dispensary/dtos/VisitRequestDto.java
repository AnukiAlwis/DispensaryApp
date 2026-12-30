package com.anucode.dispensary.dtos;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.UUID;

/** Booking request: the visit and its queue entry are created together, for today, with status OPEN / BOOKED. */
@Data
public class VisitRequestDto {

    @NotNull
    private UUID patientId;

    @NotNull
    private UUID doctorId;
}
