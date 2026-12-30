package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.InvestigationItemDto;
import com.anucode.dispensary.dtos.OutsidePrescriptionItemDto;
import com.anucode.dispensary.dtos.SectionListDto;
import com.anucode.dispensary.dtos.SectionListUpdateDto;
import com.anucode.dispensary.dtos.TreatmentItemDto;
import com.anucode.dispensary.dtos.VisitClinicalDetailDto;

import java.util.UUID;

/**
 * The list sections of a consultation (investigations, treatments, outside prescription).
 * Each is saved as a whole list in one transaction ("replace-list"), guarded by the consultation
 * draft's version, and every successful save advances that version.
 */
public interface VisitClinicalSectionService {

    SectionListDto<InvestigationItemDto> getInvestigations(UUID tenantId, UUID visitId);

    SectionListDto<InvestigationItemDto> replaceInvestigations(UUID tenantId, UUID currentUserId, UUID visitId,
                                                              SectionListUpdateDto<InvestigationItemDto> request);

    SectionListDto<TreatmentItemDto> getTreatments(UUID tenantId, UUID visitId);

    /**
     * Replaces the treatments. Marks the bill as needing recalculation only when the set of billed
     * fees really changes (a fee added, changed, or a priced treatment added or removed).
     */
    SectionListDto<TreatmentItemDto> replaceTreatments(UUID tenantId, UUID currentUserId, UUID visitId,
                                                      SectionListUpdateDto<TreatmentItemDto> request);

    SectionListDto<OutsidePrescriptionItemDto> getOutsidePrescription(UUID tenantId, UUID visitId);

    SectionListDto<OutsidePrescriptionItemDto> replaceOutsidePrescription(UUID tenantId, UUID currentUserId, UUID visitId,
                                                                         SectionListUpdateDto<OutsidePrescriptionItemDto> request);

    /** Clinical content of a visit for the visit history. Contains no fees or amounts. */
    VisitClinicalDetailDto getClinicalDetail(UUID tenantId, UUID visitId);
}
