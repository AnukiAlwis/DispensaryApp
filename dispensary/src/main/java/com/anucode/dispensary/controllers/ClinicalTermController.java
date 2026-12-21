package com.anucode.dispensary.controllers;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.dtos.*;
import com.anucode.dispensary.entities.ClinicalTerm;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.ClinicalTermService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Per-tenant Symptoms and Diseases lists used for suggestions while typing clinical notes. */
@RestController
@RequestMapping("/clinical-terms")
@RequiredArgsConstructor
public class ClinicalTermController {

    private static final String CAN_READ = "hasAnyAuthority('" + Permissions.CONSULT_VIEW + "','"
            + Permissions.PATIENT_VIEW + "','" + Permissions.CLINICAL_TERMS_MANAGE + "')";
    private static final String CAN_MANAGE = "hasAuthority('" + Permissions.CLINICAL_TERMS_MANAGE + "')";

    private final ClinicalTermService termService;

    private UUID tenantId() {
        return UUID.fromString(TenantContext.getTenantId());
    }

    @GetMapping
    @PreAuthorize(CAN_READ)
    public ResponseEntity<List<ClinicalTermDto>> list(@RequestParam(required = false) ClinicalTerm.Category category) {
        return ResponseEntity.ok(termService.list(tenantId(), category));
    }

    @PostMapping
    @PreAuthorize(CAN_MANAGE)
    public ResponseEntity<ClinicalTermDto> add(@Valid @RequestBody ClinicalTermRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(termService.add(tenantId(), TenantContext.getCurrentUser(), request.getCategory(), request.getTerm()));
    }

    @PostMapping("/bulk")
    @PreAuthorize(CAN_MANAGE)
    public ResponseEntity<ClinicalTermBulkResultDto> addAll(@Valid @RequestBody ClinicalTermBulkRequestDto request) {
        return ResponseEntity.ok(termService.addAll(tenantId(), TenantContext.getCurrentUser(), request.getCategory(), request.getTerms()));
    }

    @PutMapping("/{id}")
    @PreAuthorize(CAN_MANAGE)
    public ResponseEntity<ClinicalTermDto> update(@PathVariable UUID id, @Valid @RequestBody ClinicalTermUpdateDto request) {
        return ResponseEntity.ok(termService.update(tenantId(), TenantContext.getCurrentUser(), id, request.getTerm()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(CAN_MANAGE)
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        termService.delete(tenantId(), id);
        return ResponseEntity.noContent().build();
    }
}
