package com.anucode.dispensary.dtos;

import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
public class VisitResponseDto {

    private UUID id;
    private UUID patientId;
    private String patientName;
    private UUID doctorId;
    private String doctorName;
    private LocalDateTime visitTime;
    private String status;
    private BigDecimal doctorFee;

    /** The queue entry the visit was booked with; the three fields are null for an unlinked (older) visit. */
    private UUID queueEntryId;
    private Integer queueNumber;
    private String queueStatus;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private UUID createdById;

    private List<VisitNoteResponseDto> notes;

    /** Clinical content (diagnosis, investigations, treatments without fees, outside drugs). */
    private VisitClinicalDetailDto clinicalDetail;
}
