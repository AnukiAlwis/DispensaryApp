## Why

The consultation records a single free-text "clinical notes" box plus a prescription. The redesigned workflow needs structured clinical sections: diagnosis, investigations, treatments, in-house prescription and outside prescription. Billing must also match the new model: separate Doctor, Treatments and Pharmacy panels, a clear "needs recalculation" state, and a Complete action that is only possible with an up-to-date bill. Some clinic treatments carry a price, so treatments need an optional fee that flows into the bill.

## What Changes

- **Preliminary Diagnosis tab**: presenting complaint, examination findings and working diagnosis as plain free-text fields (no quick-pick chips; a word auto-suggest mechanism is a planned later change).
- **Investigations tab**: a table of tests with notes (add, edit, remove rows), free-text entry.
- **Treatments tab**: procedures performed at the clinic (name, notes, **optional fee**) and an "advice to patient" box. Treatments with a fee are **billed**; treatments without a fee are not.
- **Prescription tab**: existing builder, now with drug, dose, frequency, days, qty and **amount** per row and a **medicine total**.
- **Outside Prescription tab**: drugs the patient buys elsewhere (drug, dose, frequency, days, notes). Printed separately, **not billed**, does not touch stock.
- **Billing & Discounts redesign** with three states:
  - Not calculated: empty state with prescription item count, medicine cost and treatment charges, **Review prescription** and **Confirm Prescription & Calculate Bill**.
  - Calculated: Doctor panel (fee **read-only**, discount %), an optional Treatments panel (shown only when billed treatments exist; charges read-only, discount %) and Pharmacy panel (medicine cost read-only, discount %), each with quick picks and its own net total; a Total Bill Amount bar with breakdown and amount saved; header badge "Calculated hh:mm".
  - Needs recalculation: warning strip with Recalculate and the old total struck through when the prescription or a billed treatment changes after calculation.
- **Backend/DB**: new tables for investigations, treatments (with fee) and outside prescription items; endpoints to read and save them as part of the consultation draft; `Bill` gains treatment totals and `calculatedAt`.
- Complete stays disabled until the bill is calculated and current (enforced in UI and server-side at completion).

## Capabilities

### New Capabilities
- `consultation-diagnosis`: Preliminary Diagnosis tab fields.
- `consultation-investigations`: Investigation items table.
- `consultation-treatments`: Clinic procedures with optional fees, and advice to patient.
- `consultation-outside-prescription`: Non-billed outside drugs, printed separately.
- `consultation-billing-panels`: Redesigned billing states, Doctor / Treatments / Pharmacy panels and stale-bill handling.

### Modified Capabilities
- (none at spec level; the Prescription tab amount column and medicine total are specified as an ADDED requirement under `prescription-management`, because that capability only exists in the pending `doctor-consultation-workspace` change)

## Impact

- **Backend**: new entities `VisitInvestigation`, `VisitTreatment` (with `fee`), `OutsidePrescriptionItem` (each tied to a visit and tenant), repositories, DTOs, service methods and endpoints under `/visits/{visitId}/...`; `Bill` gains `treatmentTotal`, `treatmentDiscountPct`, `treatmentTotalFinal` and `calculatedAt`; `Visit` gains `billingInputsChangedAt` for stale detection; `VisitConsultation` gains `treatmentDiscountPct`; completion validates the bill is current.
- **Frontend**: new tab components, `BillingSection` rewritten, `PrescriptionBuilder` gains amount column and total, `ClinicalNotesSection` removed.
- **Existing dispensing/billing flow**: the pharmacy bill's grand total now includes the treatment charges; `BillServiceImpl` recalculation (which re-derives medicine totals after dispensing) must keep the treatment component.
- **Print**: outside prescription is rendered as its own printable page/section; no fees are printed (see `consultation-workspace-layout`).
- **Depends on**: `consultation-draft-persistence` (save/resume) and `consultation-workspace-layout` (tabs host).
