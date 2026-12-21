package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.ClinicalTermBulkResultDto;
import com.anucode.dispensary.dtos.ClinicalTermDto;
import com.anucode.dispensary.entities.ClinicalTerm;

import java.util.List;
import java.util.UUID;

public interface ClinicalTermService {
    List<ClinicalTermDto> list(UUID tenantId, ClinicalTerm.Category category);

    ClinicalTermDto add(UUID tenantId, UUID userId, ClinicalTerm.Category category, String term);

    ClinicalTermBulkResultDto addAll(UUID tenantId, UUID userId, ClinicalTerm.Category category, List<String> terms);

    ClinicalTermDto update(UUID tenantId, UUID userId, UUID termId, String term);

    void delete(UUID tenantId, UUID termId);
}
