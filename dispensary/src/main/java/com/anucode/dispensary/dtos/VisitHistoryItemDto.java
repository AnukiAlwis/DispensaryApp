package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** A completed visit in a patient's history. Clinical content only: no fees or billing amounts. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VisitHistoryItemDto {
    private UUID visitId;
    private LocalDateTime visitTime;
    private String doctorName;
    private String workingDiagnosis;
    private VisitClinicalDetailDto clinicalDetail;
    private List<PrescriptionLine> prescription;
    private List<String> notes;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PrescriptionLine {
        private String drug;
        private String dose;
        private String frequency;
        private Integer days;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PageDto {
        private List<VisitHistoryItemDto> items;
        private long total;
        private int page;
        private int size;
    }
}
