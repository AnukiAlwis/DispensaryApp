package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.BillDiscountUpdateDto;
import com.anucode.dispensary.dtos.BillResponseDto;
import com.anucode.dispensary.entities.Bill;
import com.anucode.dispensary.entities.BillLineItem;
import com.anucode.dispensary.entities.Prescription;
import com.anucode.dispensary.entities.Role;
import com.anucode.dispensary.entities.Tenant;
import com.anucode.dispensary.entities.User;
import com.anucode.dispensary.entities.Visit;
import com.anucode.dispensary.entities.VisitTreatment;
import com.anucode.dispensary.repos.*;
import com.anucode.dispensary.services.serviceImpl.BillServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BillServiceImplTest {

    @Mock BillRepository billRepository;
    @Mock BillLineItemRepository billLineItemRepository;
    @Mock VisitRepository visitRepository;
    @Mock PrescriptionRepository prescriptionRepository;
    @Mock PrescriptionItemRepository prescriptionItemRepository;
    @Mock DispenseRepository dispenseRepository;
    @Mock MedicineRepository medicineRepository;
    @Mock UserRepository userRepository;
    @Mock PatientRepository patientRepository;
    @Mock VisitTreatmentRepository visitTreatmentRepository;

    BillServiceImpl service;

    UUID tenantId = UUID.randomUUID();
    UUID userId = UUID.randomUUID();
    Tenant tenant;
    Visit visit;
    Prescription prescription;
    Bill bill;
    User doctor;

    @BeforeEach
    void setUp() {
        service = new BillServiceImpl(billRepository, billLineItemRepository, visitRepository, prescriptionRepository,
                prescriptionItemRepository, dispenseRepository, medicineRepository, userRepository, patientRepository,
                visitTreatmentRepository, new ModelMapper());

        tenant = new Tenant();
        tenant.setId(tenantId);

        Role doctorRole = new Role();
        doctorRole.setName("DOCTOR");
        doctor = new User();
        doctor.setId(userId);
        doctor.setRoles(Set.of(doctorRole));
        doctor.setDoctorCharge(new BigDecimal("1000.00"));

        visit = new Visit();
        visit.setId(UUID.randomUUID());
        visit.setTenant(tenant);
        visit.setDoctor(doctor);

        prescription = new Prescription();
        prescription.setId(UUID.randomUUID());
        prescription.setTenant(tenant);
        prescription.setVisit(visit);

        bill = new Bill();
        bill.setId(UUID.randomUUID());
        bill.setTenant(tenant);
        bill.setPrescription(prescription);
        bill.setDoctorFee(new BigDecimal("1000.00"));
        bill.setStatus(Bill.Status.DUE);

        lenient().when(billRepository.findById(bill.getId())).thenReturn(Optional.of(bill));
        lenient().when(userRepository.findById(userId)).thenReturn(Optional.of(doctor));
        lenient().when(billLineItemRepository.findByBillId(any())).thenReturn(List.of(medicineLine("500.00")));
        lenient().when(visitTreatmentRepository.findByVisitIdOrderBySortOrderAsc(visit.getId())).thenReturn(List.of());
    }

    private BillLineItem medicineLine(String total) {
        BillLineItem line = new BillLineItem();
        line.setId(UUID.randomUUID());
        line.setQty(1);
        line.setUnitPrice(new BigDecimal(total));
        line.setLineTotal(new BigDecimal(total));
        return line;
    }

    private VisitTreatment treatment(String fee) {
        return VisitTreatment.builder().name("t").fee(fee == null ? null : new BigDecimal(fee)).sortOrder(0).build();
    }

    private void givenTreatments(VisitTreatment... treatments) {
        when(visitTreatmentRepository.findByVisitIdOrderBySortOrderAsc(visit.getId())).thenReturn(List.of(treatments));
    }

    // ------------------------------------------------------------ totals

    @Test
    void netTotalsMatchTheSpecExample() {
        // doctor fee 1000 @10%, treatments 600 @0%, medicine 500 @20%  ->  900 + 600 + 400 = 1900, saved 200
        bill.setDoctorDiscountPct(10);
        bill.setTreatmentDiscountPct(0);
        bill.setPharmacyDiscountPct(20);
        givenTreatments(treatment("600.00"));

        BillResponseDto dto = service.calculateBill(tenantId, userId, bill.getId());

        assertEquals(0, new BigDecimal("900").compareTo(dto.getDoctorFeeFinal()));
        assertEquals(0, new BigDecimal("600").compareTo(dto.getTreatmentTotalFinal()));
        assertEquals(0, new BigDecimal("400").compareTo(dto.getMedicineTotalFinal()));
        assertEquals(0, new BigDecimal("1900").compareTo(dto.getGrandTotal()));

        BigDecimal gross = dto.getDoctorFee().add(dto.getTreatmentTotal()).add(dto.getMedicineTotal());
        assertEquals(0, new BigDecimal("200").compareTo(gross.subtract(dto.getGrandTotal())), "amount saved");
    }

    @Test
    void theTreatmentsDiscountAppliesOnlyToTheTreatmentsCharge() {
        bill.setTreatmentDiscountPct(50);
        givenTreatments(treatment("600.00"), treatment("200.00"));

        BillResponseDto dto = service.calculateBill(tenantId, userId, bill.getId());

        assertEquals(0, new BigDecimal("800").compareTo(dto.getTreatmentTotal()));
        assertEquals(0, new BigDecimal("400").compareTo(dto.getTreatmentTotalFinal()));
        assertEquals(0, new BigDecimal("1000").compareTo(dto.getDoctorFeeFinal()));   // untouched
        assertEquals(0, new BigDecimal("500").compareTo(dto.getMedicineTotalFinal())); // untouched
        assertEquals(0, new BigDecimal("1900").compareTo(dto.getGrandTotal()));
    }

    @Test
    void unpricedTreatmentsAreNotBilled() {
        givenTreatments(treatment(null), treatment("0.00"));

        BillResponseDto dto = service.calculateBill(tenantId, userId, bill.getId());

        assertEquals(0, BigDecimal.ZERO.compareTo(dto.getTreatmentTotal()));
        assertEquals(0, new BigDecimal("1500").compareTo(dto.getGrandTotal())); // doctor 1000 + medicine 500
    }

    // ------------------------------------------------------------ calculatedAt / isStale

    @Test
    void calculatingStampsCalculatedAtAndIsNotStale() {
        assertNull(bill.getCalculatedAt());

        BillResponseDto dto = service.calculateBill(tenantId, userId, bill.getId());

        assertNotNull(dto.getCalculatedAt());
        assertFalse(dto.getIsStale());
    }

    @Test
    void aBillThatWasNeverCalculatedIsNotReportedStale() {
        visit.setBillingInputsChangedAt(LocalDateTime.now());

        BillResponseDto dto = service.getBill(tenantId, bill.getId());

        assertNull(dto.getCalculatedAt());
        assertFalse(dto.getIsStale());
    }

    @Test
    void aChangeAfterCalculationMakesTheBillStaleAndRecalculatingClearsIt() {
        service.calculateBill(tenantId, userId, bill.getId());

        visit.setBillingInputsChangedAt(bill.getCalculatedAt().plusSeconds(5));
        assertTrue(service.getBill(tenantId, bill.getId()).getIsStale());

        bill.setCalculatedAt(visit.getBillingInputsChangedAt().plusSeconds(5)); // recalculated later
        assertFalse(service.getBill(tenantId, bill.getId()).getIsStale());
    }

    @Test
    void aChangeBeforeCalculationDoesNotMakeTheBillStale() {
        visit.setBillingInputsChangedAt(LocalDateTime.now().minusMinutes(5));
        service.calculateBill(tenantId, userId, bill.getId());

        assertFalse(service.getBill(tenantId, bill.getId()).getIsStale());
    }

    // ------------------------------------------------------------ automatic recalculation

    private void givenTheVisitHasThisBill() {
        when(prescriptionRepository.findByVisitId(visit.getId())).thenReturn(Optional.of(prescription));
        when(billRepository.findByPrescription_Id(prescription.getId())).thenReturn(Optional.of(bill));
    }

    @Test
    void aCalculatedBillIsRecalculatedStraightAwayAndIsNoLongerStale() {
        givenTheVisitHasThisBill();
        service.calculateBill(tenantId, userId, bill.getId());
        assertEquals(0, new BigDecimal("1500.00").compareTo(bill.getGrandTotal()));

        // a medicine was added after calculation: the prescription now bills 800 of medicine
        visit.setBillingInputsChangedAt(LocalDateTime.now());
        when(billLineItemRepository.findByBillId(any())).thenReturn(List.of(medicineLine("800.00")));

        assertTrue(service.recalculateIfAlreadyCalculated(visit.getId()));
        assertEquals(0, new BigDecimal("1800.00").compareTo(bill.getGrandTotal()));
        assertFalse(service.getBill(tenantId, bill.getId()).getIsStale());
    }

    @Test
    void recalculationKeepsTheDiscounts() {
        givenTheVisitHasThisBill();
        bill.setDoctorDiscountPct(20);
        service.calculateBill(tenantId, userId, bill.getId());

        when(billLineItemRepository.findByBillId(any())).thenReturn(List.of(medicineLine("800.00")));
        service.recalculateIfAlreadyCalculated(visit.getId());

        assertEquals(20, bill.getDoctorDiscountPct());
        assertEquals(0, new BigDecimal("800.00").compareTo(bill.getDoctorFeeFinal()));
        assertEquals(0, new BigDecimal("1600.00").compareTo(bill.getGrandTotal()));
    }

    @Test
    void aBillThatWasNeverCalculatedIsLeftAlone() {
        givenTheVisitHasThisBill();

        assertFalse(service.recalculateIfAlreadyCalculated(visit.getId()));
        assertNull(bill.getCalculatedAt());
        verify(billRepository, never()).save(any());
    }

    @Test
    void paidOrVoidBillsAreNeverRecalculated() {
        givenTheVisitHasThisBill();
        for (Bill.Status status : List.of(Bill.Status.PAID, Bill.Status.VOID)) {
            bill.setCalculatedAt(LocalDateTime.now().minusHours(1));
            bill.setStatus(status);
            assertFalse(service.recalculateIfAlreadyCalculated(visit.getId()));
        }
        verify(billRepository, never()).save(any());
    }

    @Test
    void aVisitWithoutABillIsIgnored() {
        when(prescriptionRepository.findByVisitId(visit.getId())).thenReturn(Optional.empty());

        assertFalse(service.recalculateIfAlreadyCalculated(visit.getId()));
    }

    // ------------------------------------------------------------ discounts and the doctor fee

    @Test
    void discountUpdateAppliesAllThreeDiscountsAndNeverChangesTheDoctorFee() {
        BillDiscountUpdateDto dto = new BillDiscountUpdateDto();
        dto.setDoctorDiscountPct(10);
        dto.setPharmacyDiscountPct(20);
        dto.setTreatmentDiscountPct(5);
        givenTreatments(treatment("600.00"));

        BillResponseDto result = service.updateDiscounts(tenantId, userId, bill.getId(), dto);

        assertEquals(10, result.getDoctorDiscountPct());
        assertEquals(20, result.getPharmacyDiscountPct());
        assertEquals(5, result.getTreatmentDiscountPct());
        assertEquals(0, new BigDecimal("1000.00").compareTo(result.getDoctorFee())); // fee itself unchanged
        // the update DTO has no doctor-fee property, so no client can send one that is applied
        assertFalse(java.util.Arrays.stream(BillDiscountUpdateDto.class.getDeclaredFields())
                .anyMatch(f -> f.getName().toLowerCase().contains("fee")));
    }

    // ------------------------------------------------------------ recalculation keeps the treatments (creation / after dispensing)

    @Test
    void theRecalculationAtCreationKeepsTheTreatmentsChargeAndItsDiscount() {
        // createBill (and the recalculation used after dispensing) go through the same shared totals
        when(visitRepository.findById(visit.getId())).thenReturn(Optional.of(visit));
        when(prescriptionRepository.findByVisitId(visit.getId())).thenReturn(Optional.of(prescription));
        givenTreatments(treatment("600.00"));

        var create = new com.anucode.dispensary.dtos.BillCreateDto();
        create.setVisitId(visit.getId());
        service.createBill(tenantId, userId, create);

        ArgumentCaptor<Bill> saved = ArgumentCaptor.forClass(Bill.class);
        verify(billRepository, org.mockito.Mockito.atLeastOnce()).save(saved.capture());
        Bill last = saved.getAllValues().get(saved.getAllValues().size() - 1);

        assertEquals(0, new BigDecimal("600").compareTo(last.getTreatmentTotal()));
        assertEquals(0, new BigDecimal("600").compareTo(last.getTreatmentTotalFinal()));
        // doctor 1000 + treatments 600 + medicine 500 (from the mocked line items)
        assertEquals(0, new BigDecimal("2100").compareTo(last.getGrandTotal()));
        assertNull(last.getCalculatedAt(), "creating the bill must not mark it as calculated by the doctor");
    }
}
