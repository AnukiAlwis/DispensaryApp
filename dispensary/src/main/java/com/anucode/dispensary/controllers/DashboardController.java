package com.anucode.dispensary.controllers;

import com.anucode.dispensary.config.TenantContext;
import com.anucode.dispensary.dtos.dashboard.DashboardDtos.*;
import com.anucode.dispensary.exception.InvalidRequestException;
import com.anucode.dispensary.security.Permissions;
import com.anucode.dispensary.services.dashboard.DashboardPeriod;
import com.anucode.dispensary.services.dashboard.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Read-only dashboards. My day (/dashboard/doctor/**) always uses the signed-in doctor and never takes a
 * doctor id. Clinic (/dashboard/owner/**) covers the whole clinic. Every figure is limited to the
 * signed-in user's clinic. period is today, this-week, this-month or last-month (default today).
 */
@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private static final String DOCTOR = "hasAuthority('" + Permissions.DASHBOARD_DOCTOR_VIEW + "')";
    private static final String OWNER = "hasAuthority('" + Permissions.DASHBOARD_OWNER_VIEW + "')";

    private final DashboardService dashboardService;

    private static UUID tenantId() {
        return UUID.fromString(TenantContext.getTenantId());
    }

    private static UUID currentUser() {
        return TenantContext.getCurrentUser();
    }

    private static DashboardPeriod period(String value) {
        try {
            return DashboardPeriod.parse(value);
        } catch (IllegalArgumentException e) {
            throw new InvalidRequestException(e.getMessage());
        }
    }

    // ---- My day ----

    @GetMapping("/doctor/queue")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<DoctorQueueDto> doctorQueue() {
        return ResponseEntity.ok(dashboardService.doctorQueue(tenantId(), currentUser()));
    }

    @GetMapping("/doctor/activity")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<DoctorActivityDto> doctorActivity(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.doctorActivity(tenantId(), currentUser(), period(period)));
    }

    @GetMapping("/doctor/money")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<DoctorMoneyDto> doctorMoney(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.doctorMoney(tenantId(), currentUser(), period(period)));
    }

    @GetMapping("/doctor/unfinished")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<DoctorUnfinishedDto> doctorUnfinished() {
        return ResponseEntity.ok(dashboardService.doctorUnfinished(tenantId(), currentUser()));
    }

    @GetMapping("/doctor/clinical")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<DoctorClinicalDto> doctorClinical(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.doctorClinical(tenantId(), currentUser(), period(period)));
    }

    @GetMapping("/doctor/visits")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<RecordsPageDto<VisitItemDto>> doctorVisits(@RequestParam(required = false) String period,
                                                                    @RequestParam(defaultValue = "0") int page,
                                                                    @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(dashboardService.doctorVisits(tenantId(), currentUser(), period(period), page, size));
    }

    @GetMapping("/doctor/bills")
    @PreAuthorize(DOCTOR)
    public ResponseEntity<RecordsPageDto<BillItemDto>> doctorBills(@RequestParam(required = false) String period,
                                                                  @RequestParam(defaultValue = "0") int page,
                                                                  @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(dashboardService.doctorBills(tenantId(), currentUser(), period(period), page, size));
    }

    // ---- Clinic ----

    @GetMapping("/owner/money")
    @PreAuthorize(OWNER)
    public ResponseEntity<OwnerMoneyDto> ownerMoney(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.ownerMoney(tenantId(), period(period)));
    }

    @GetMapping("/owner/revenue-series")
    @PreAuthorize(OWNER)
    public ResponseEntity<RevenueSeriesDto> ownerRevenueSeries(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.ownerRevenueSeries(tenantId(), period(period)));
    }

    @GetMapping("/owner/flow")
    @PreAuthorize(OWNER)
    public ResponseEntity<OwnerFlowDto> ownerFlow(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.ownerFlow(tenantId(), period(period)));
    }

    @GetMapping("/owner/doctors")
    @PreAuthorize(OWNER)
    public ResponseEntity<OwnerDoctorsDto> ownerDoctors(@RequestParam(required = false) String period) {
        return ResponseEntity.ok(dashboardService.ownerDoctors(tenantId(), period(period)));
    }

    /** status is paid (default, the bills behind revenue) or unpaid. */
    @GetMapping("/owner/bills")
    @PreAuthorize(OWNER)
    public ResponseEntity<RecordsPageDto<BillItemDto>> ownerBills(@RequestParam(required = false) String period,
                                                                 @RequestParam(defaultValue = "paid") String status,
                                                                 @RequestParam(defaultValue = "0") int page,
                                                                 @RequestParam(defaultValue = "10") int size) {
        boolean paid = switch (status.trim().toLowerCase()) {
            case "paid" -> true;
            case "unpaid", "due" -> false;
            default -> throw new InvalidRequestException("Unknown status '" + status + "'. Use paid or unpaid.");
        };
        return ResponseEntity.ok(dashboardService.ownerBills(tenantId(), period(period), paid, page, size));
    }

    @GetMapping("/owner/visits")
    @PreAuthorize(OWNER)
    public ResponseEntity<RecordsPageDto<VisitItemDto>> ownerVisits(@RequestParam(required = false) String period,
                                                                   @RequestParam(required = false) UUID doctorId,
                                                                   @RequestParam(defaultValue = "0") int page,
                                                                   @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(dashboardService.ownerVisits(tenantId(), period(period), doctorId, page, size));
    }

    @GetMapping("/owner/no-shows")
    @PreAuthorize(OWNER)
    public ResponseEntity<RecordsPageDto<VisitItemDto>> ownerNoShows(@RequestParam(required = false) String period,
                                                                    @RequestParam(defaultValue = "0") int page,
                                                                    @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(dashboardService.ownerNoShows(tenantId(), period(period), page, size));
    }
}
