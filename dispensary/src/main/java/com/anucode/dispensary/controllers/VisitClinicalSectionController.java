package com.anucode.dispensary.controllers;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.dtos.InvestigationItemDto;
import com.anucode.dispensary.dtos.OutsidePrescriptionItemDto;
import com.anucode.dispensary.dtos.SectionListDto;
import com.anucode.dispensary.dtos.SectionListUpdateDto;
import com.anucode.dispensary.dtos.TreatmentItemDto;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.VisitClinicalSectionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Replace-list endpoints for the consultation's investigations, treatments and outside prescription. */
@RestController
@RequestMapping("/visits/{visitId}")
@RequiredArgsConstructor
public class VisitClinicalSectionController {

    private final VisitClinicalSectionService sectionService;

    private UUID tenantId() {
        return UUID.fromString(TenantContext.getTenantId());
    }

    // ---- investigations

    @GetMapping("/investigations")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_VIEW + "')")
    public ResponseEntity<SectionListDto<InvestigationItemDto>> getInvestigations(@PathVariable UUID visitId) {
        return ResponseEntity.ok(sectionService.getInvestigations(tenantId(), visitId));
    }

    @PutMapping("/investigations")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_EDIT + "')")
    public ResponseEntity<SectionListDto<InvestigationItemDto>> replaceInvestigations(
            @PathVariable UUID visitId,
            @Valid @RequestBody SectionListUpdateDto<InvestigationItemDto> request) {
        return ResponseEntity.ok(sectionService.replaceInvestigations(tenantId(), TenantContext.getCurrentUser(), visitId, request));
    }

    // ---- treatments

    @GetMapping("/treatments")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_VIEW + "')")
    public ResponseEntity<SectionListDto<TreatmentItemDto>> getTreatments(@PathVariable UUID visitId) {
        return ResponseEntity.ok(sectionService.getTreatments(tenantId(), visitId));
    }

    @PutMapping("/treatments")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_EDIT + "')")
    public ResponseEntity<SectionListDto<TreatmentItemDto>> replaceTreatments(
            @PathVariable UUID visitId,
            @Valid @RequestBody SectionListUpdateDto<TreatmentItemDto> request) {
        return ResponseEntity.ok(sectionService.replaceTreatments(tenantId(), TenantContext.getCurrentUser(), visitId, request));
    }

    // ---- outside prescription

    @GetMapping("/outside-prescription")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_VIEW + "')")
    public ResponseEntity<SectionListDto<OutsidePrescriptionItemDto>> getOutsidePrescription(@PathVariable UUID visitId) {
        return ResponseEntity.ok(sectionService.getOutsidePrescription(tenantId(), visitId));
    }

    @PutMapping("/outside-prescription")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_EDIT + "')")
    public ResponseEntity<SectionListDto<OutsidePrescriptionItemDto>> replaceOutsidePrescription(
            @PathVariable UUID visitId,
            @Valid @RequestBody SectionListUpdateDto<OutsidePrescriptionItemDto> request) {
        return ResponseEntity.ok(sectionService.replaceOutsidePrescription(tenantId(), TenantContext.getCurrentUser(), visitId, request));
    }
}
