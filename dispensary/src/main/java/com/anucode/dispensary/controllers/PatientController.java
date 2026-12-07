package com.anucode.dispensary.controllers;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.dtos.PatientRequestDto;
import com.anucode.dispensary.dtos.PatientResponseDto;
import com.anucode.dispensary.dtos.PatientSummaryEditDto;
import com.anucode.dispensary.dtos.PatientSummaryUpdateDto;
import com.anucode.dispensary.dtos.VisitHistoryItemDto;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.PatientService;
import com.anucode.dispensary.services.PatientSummaryService;
import com.anucode.dispensary.services.PatientVisitHistoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/patients")
@RequiredArgsConstructor
public class PatientController {

    private final PatientService patientService;
    private final PatientSummaryService patientSummaryService;
    private final PatientVisitHistoryService patientVisitHistoryService;

    @PostMapping
    @PreAuthorize("hasAuthority('" + Permissions.PATIENT_EDIT + "')")
    public ResponseEntity<String> createPatient(@Valid @RequestBody PatientRequestDto request) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        UUID createdById = TenantContext.getCurrentUser();
        String patientId = patientService.createPatient(tenantId, request, createdById);

        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(patientId)
                .toUri();

        return ResponseEntity.created(location).body(patientId);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PATIENT_VIEW + "')")
    public ResponseEntity<PatientResponseDto> getPatient(@PathVariable UUID id) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        return ResponseEntity.ok(patientService.getPatientById(tenantId, id));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('" + Permissions.PATIENT_EDIT + "')")
    public ResponseEntity<PatientResponseDto> updatePatient(@PathVariable UUID id,
                                                            @Valid @RequestBody PatientRequestDto request) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        UUID currentUserId = TenantContext.getCurrentUser();
        return ResponseEntity.ok(patientService.updatePatient(tenantId, currentUserId, id, request));
    }

    @GetMapping
    @PreAuthorize("hasAuthority('" + Permissions.PATIENT_VIEW + "')")
    public ResponseEntity<List<PatientResponseDto>> searchPatients(@RequestParam String search) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        return ResponseEntity.ok(patientService.searchPatients(tenantId, search));
    }

    /**
     * Partial update of allergies, Social Summary and History Summary. Any user with consult-edit or
     * patient-edit permission in the patient's tenant may use it (not only the treating doctor).
     */
    @PatchMapping("/{id}/summaries")
    @PreAuthorize("hasAnyAuthority('" + Permissions.CONSULT_EDIT + "', '" + Permissions.PATIENT_EDIT + "')")
    public ResponseEntity<PatientResponseDto> updateSummaries(@PathVariable UUID id,
                                                              @Valid @RequestBody PatientSummaryUpdateDto request) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        UUID currentUserId = TenantContext.getCurrentUser();
        return ResponseEntity.ok(patientSummaryService.updateSummaries(tenantId, currentUserId, id, request));
    }

    /** The History Summary edit log, newest first. */
    @GetMapping("/{id}/history-summary/edits")
    @PreAuthorize("hasAnyAuthority('" + Permissions.CONSULT_VIEW + "', '" + Permissions.PATIENT_VIEW + "')")
    public ResponseEntity<PatientSummaryEditDto.PageDto> getHistoryEdits(@PathVariable UUID id,
                                                                         @RequestParam(defaultValue = "0") int page,
                                                                         @RequestParam(defaultValue = "20") int size) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        return ResponseEntity.ok(patientSummaryService.getHistoryEdits(tenantId, id, page, size));
    }

    /** The patient's completed visits, newest first, with their clinical detail. */
    @GetMapping("/{id}/visit-history")
    @PreAuthorize("hasAnyAuthority('" + Permissions.CONSULT_VIEW + "', '" + Permissions.PATIENT_VIEW + "')")
    public ResponseEntity<VisitHistoryItemDto.PageDto> getVisitHistory(@PathVariable UUID id,
                                                                       @RequestParam(defaultValue = "0") int page,
                                                                       @RequestParam(defaultValue = "20") int size) {
        UUID tenantId = UUID.fromString(TenantContext.getTenantId());
        return ResponseEntity.ok(patientVisitHistoryService.getVisitHistory(tenantId, id, page, size));
    }
}
