package com.anucode.dispensary.services.serviceImpl;

import com.anucode.dispensary.dtos.DailySummaryDto;
import com.anucode.dispensary.entities.Bill;
import com.anucode.dispensary.entities.QueueEntry;
import com.anucode.dispensary.repos.BillRepository;
import com.anucode.dispensary.repos.DashboardQueries;
import com.anucode.dispensary.repos.QueueEntryRepository;
import com.anucode.dispensary.services.SummaryService;
import com.anucode.dispensary.services.dashboard.DashboardDefinitions;
import com.anucode.dispensary.services.dashboard.DashboardRows.BillRow;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SummaryServiceImpl implements SummaryService {

    private final QueueEntryRepository queueEntryRepository;
    private final BillRepository billRepository;
    private final DashboardQueries dashboardQueries;

    @Override
    public DailySummaryDto getDailySummary(UUID tenantId, UUID doctorId, LocalDate date) {
        long patientsWaiting = queueEntryRepository.countByTenantIdAndDoctorIdAndQueueDateAndStatus(
                tenantId, doctorId, date, QueueEntry.Status.CHECKED_IN_WAITING);
        long patientsServed = queueEntryRepository.countByTenantIdAndDoctorIdAndQueueDateAndStatus(
                tenantId, doctorId, date, QueueEntry.Status.SERVED);
        BigDecimal totalIncome = billRepository.sumIncomeByDoctorAndDate(tenantId, doctorId, date);

        DailySummaryDto dto = new DailySummaryDto();
        dto.setPatientsWaiting(patientsWaiting);
        dto.setPatientsServed(patientsServed);
        dto.setTotalIncome(totalIncome != null ? totalIncome : BigDecimal.ZERO);
        dto.setTotalCharity(charity(tenantId, doctorId, date));
        return dto;
    }

    /** Same figure as the dashboard's "Discounts given": the doctor's paid bills created that day. */
    private BigDecimal charity(UUID tenantId, UUID doctorId, LocalDate date) {
        List<DashboardDefinitions.BillAmounts> paidBills = dashboardQueries
                .billsCreated(tenantId, date.atStartOfDay(), date.plusDays(1).atStartOfDay(), List.of(Bill.Status.PAID))
                .stream()
                .filter(bill -> doctorId.equals(bill.doctorId()))
                .map(BillRow::amounts)
                .toList();
        return DashboardDefinitions.discountsGiven(paidBills);
    }
}
