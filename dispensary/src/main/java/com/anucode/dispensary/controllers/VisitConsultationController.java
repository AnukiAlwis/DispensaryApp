package com.anucode.dispensary.controllers;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.dtos.VisitConsultationDto;
import com.anucode.dispensary.dtos.VisitConsultationUpdateDto;
import com.anucode.dispensary.exception.PermissionDeniedException;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.VisitConsultationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/visits/{visitId}/consultation")
@RequiredArgsConstructor
public class VisitConsultationController {

    private final VisitConsultationService consultationService;

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_VIEW + "')")
    public ResponseEntity<VisitConsultationDto> get(@PathVariable UUID visitId) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        return ResponseEntity.ok(consultationService.get(tenantId, visitId));
    }

    @PutMapping
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_EDIT + "')")
    public ResponseEntity<VisitConsultationDto> update(@PathVariable UUID visitId,
                                                       @Valid @RequestBody VisitConsultationUpdateDto request) {
        // Changing any discount needs the discounts permission, not just consult-edit
        boolean changesDiscount = request.getDoctorDiscountPct() != null
                || request.getPharmacyDiscountPct() != null
                || request.getTreatmentDiscountPct() != null;
        if (changesDiscount && !hasAuthority(Permissions.DISCOUNTS_ADD)) {
            throw new PermissionDeniedException("You do not have permission to change discounts");
        }

        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        UUID currentUserId = TenantContext.getCurrentUser();
        return ResponseEntity.ok(consultationService.update(tenantId, currentUserId, visitId, request));
    }

    private boolean hasAuthority(String authority) {
        return SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
                .anyMatch(granted -> authority.equals(granted.getAuthority()));
    }

    @PostMapping("/complete")
    @PreAuthorize("hasAuthority('" + Permissions.CONSULT_EDIT + "')")
    public ResponseEntity<VisitConsultationDto> complete(@PathVariable UUID visitId) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        UUID currentUserId = TenantContext.getCurrentUser();
        return ResponseEntity.ok(consultationService.complete(tenantId, currentUserId, visitId));
    }
}
