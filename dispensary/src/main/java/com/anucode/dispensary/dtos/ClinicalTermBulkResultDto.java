package com.anucode.dispensary.dtos;

import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalTermBulkResultDto {
    private List<ClinicalTermDto> added;
    /** Blank, too long or already in the list (including repeats within the request). */
    private int skippedCount;
    /** The non-blank skipped lines, for the result message. */
    private List<String> skipped;
}
