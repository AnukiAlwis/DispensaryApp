package com.anucode.dispensary.services;

import com.anucode.dispensary.dtos.*;

import java.util.List;
import java.util.UUID;

public interface BillService {

    UUID createBill(UUID tenantId, UUID currentUserId, BillCreateDto dto);

    BillResponseDto getBill(UUID tenantId, UUID billId);

    BillResponseDto calculateBill(UUID tenantId, UUID currentUserId, UUID billId);

    /**
     * Recalculates the bill of this visit only if it was already calculated and is still DUE,
     * so a change to the prescription or a priced treatment shows in the bill straight away.
     * A bill never calculated, paid or void is left as it is. Returns true when it was recalculated.
     */
    boolean recalculateIfAlreadyCalculated(UUID visitId);

    BillResponseDto updateDiscounts(UUID tenantId, UUID currentUserId, UUID billId, BillDiscountUpdateDto dto);

    BillResponseDto updateStatus(UUID tenantId, UUID currentUserId, UUID billId, BillStatusUpdateDto dto);

    List<BillResponseDto> listBillsByPatient(UUID tenantId, UUID patientId);

    BillResponseDto getBillByPrescriptionId(UUID tenantId, UUID prescriptionId);
}
