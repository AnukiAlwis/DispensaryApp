package com.anucode.dispensary.dtos;

import com.anucode.dispensary.entities.ClinicalTerm;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalTermDto {
    private UUID id;
    private ClinicalTerm.Category category;
    private String term;
    private String createdByName;
    private LocalDateTime createdAt;
    private String updatedByName;
    private LocalDateTime updatedAt;

    public static ClinicalTermDto from(ClinicalTerm t) {
        return ClinicalTermDto.builder()
                .id(t.getId())
                .category(t.getCategory())
                .term(t.getTerm())
                .createdByName(t.getCreatedByName())
                .createdAt(t.getCreatedAt())
                .updatedByName(t.getUpdatedByName())
                .updatedAt(t.getUpdatedAt())
                .build();
    }
}
