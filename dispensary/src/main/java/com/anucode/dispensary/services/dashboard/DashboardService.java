package com.anucode.dispensary.services.dashboard;

import com.anucode.dispensary.dtos.dashboard.DashboardDtos.*;

import java.util.UUID;

/**
 * Read-only dashboard figures. Doctor methods take the signed-in doctor's id from the caller (never from
 * the request), so My day only ever shows that doctor's own figures. Owner methods cover the whole clinic.
 */
public interface DashboardService {

    DoctorQueueDto doctorQueue(UUID tenantId, UUID doctorId);

    DoctorActivityDto doctorActivity(UUID tenantId, UUID doctorId, DashboardPeriod period);

    DoctorMoneyDto doctorMoney(UUID tenantId, UUID doctorId, DashboardPeriod period);

    DoctorUnfinishedDto doctorUnfinished(UUID tenantId, UUID doctorId);

    DoctorClinicalDto doctorClinical(UUID tenantId, UUID doctorId, DashboardPeriod period);

    RecordsPageDto<VisitItemDto> doctorVisits(UUID tenantId, UUID doctorId, DashboardPeriod period, int page, int size);

    RecordsPageDto<BillItemDto> doctorBills(UUID tenantId, UUID doctorId, DashboardPeriod period, int page, int size);

    OwnerMoneyDto ownerMoney(UUID tenantId, DashboardPeriod period);

    RevenueSeriesDto ownerRevenueSeries(UUID tenantId, DashboardPeriod period);

    OwnerFlowDto ownerFlow(UUID tenantId, DashboardPeriod period);

    OwnerDoctorsDto ownerDoctors(UUID tenantId, DashboardPeriod period);

    /** paid = true for the bills behind revenue, false for the unpaid (due) bills. */
    RecordsPageDto<BillItemDto> ownerBills(UUID tenantId, DashboardPeriod period, boolean paid, int page, int size);

    /** doctorId is optional: null lists every doctor's visits. */
    RecordsPageDto<VisitItemDto> ownerVisits(UUID tenantId, DashboardPeriod period, UUID doctorId, int page, int size);

    RecordsPageDto<VisitItemDto> ownerNoShows(UUID tenantId, DashboardPeriod period, int page, int size);
}
