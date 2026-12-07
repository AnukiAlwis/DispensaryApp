package com.anucode.dispensary.dtos;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** One History Summary edit: full snapshots, so the client can show exactly what changed. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PatientSummaryEditDto {
    private UUID id;
    private String editedByName;
    private LocalDateTime editedAt;
    private String previousValue;
    private String newValue;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PageDto {
        private List<PatientSummaryEditDto> items;
        private long total;
        private int page;
        private int size;
    }
}
