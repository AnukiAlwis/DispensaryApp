## 1. Backend: new entities and storage

- [x] 1.1 Add `VisitInvestigation`, `VisitTreatment` (with nullable `fee` DECIMAL(10,2), `>= 0`) and `OutsidePrescriptionItem` entities (tenant, visit, fields, sortOrder) with repositories
- [x] 1.2 Add `adviceToPatient`, diagnosis fields and `treatmentDiscountPct` on `VisitConsultation` (from `consultation-draft-persistence`)
- [x] 1.3 Add `Bill.calculatedAt`, `Bill.treatmentTotal`, `Bill.treatmentDiscountPct`, `Bill.treatmentTotalFinal` (null treated as 0) and `Visit.billingInputsChangedAt`
- [x] 1.4 Add DTOs for the three lists and extend the bill response with `calculatedAt`, `isStale` and the treatment fields

## 2. Backend: endpoints and rules

- [x] 2.1 Add `GET`/`PUT /visits/{visitId}/investigations`, `/treatments` and `/outside-prescription` with replace-list semantics in one transaction, guarded by the draft version
- [x] 2.2 Validate treatment fees (optional, `>= 0`, two decimals) and reject writes for visits that are not `OPEN`; enforce tenant isolation
- [x] 2.3 Bump `Visit.billingInputsChangedAt` only on real changes to prescription items or priced treatments (compare before/after; ignore notes-only edits)
- [x] 2.4 Set `calculatedAt` when the bill is calculated; compute `treatmentTotal` from priced treatments; compute `isStale`
- [x] 2.5 Update discount calculation to cover doctor, treatments and pharmacy; make `updateDiscounts` ignore any `doctorFee` input; require `DISCOUNTS_ADD` for all three discounts
- [x] 2.6 Make completion reject missing, uncalculated or stale bills
- [x] 2.7 Keep `BillServiceImpl.calculateAndPersist` (post-dispense recalculation) including `treatmentTotalFinal` in `grandTotal` without resetting the treatment discount
- [x] 2.8 Include investigations, treatments (without fees), advice and outside items in the visit-history response (used by `patient-context-panel`)
- [x] 2.9 Service tests: replace-list, ordering, closed visit, fee validation, stale detection (prescription and treatment fee, notes-only does not bump), net totals example (1000/10%, 600/0%, 500/20% → 1900, saved 200), completion guard, doctor fee not changeable, post-dispense total keeps treatments

## 3. Frontend: types and services

- [x] 3.1 Add types and services for investigations, treatments (with fee) and outside prescription
- [x] 3.2 Extend the draft hook to save list sections (debounced, flush on tab change)
- [x] 3.3 Add the shared `ClinicalTextField` wrapper used by all clinical text inputs (the seam for the later auto-suggest change)

## 4. Frontend: tabs

- [x] 4.1 Build `DiagnosisTab` (complaint, findings, working diagnosis as plain text fields, no chips)
- [x] 4.2 Build `InvestigationsTab` (table with notes, add/edit/remove, inline duplicate-name warning, no chips)
- [x] 4.3 Build `TreatmentsTab` (procedures list with optional fee input and running treatments total, plus "Advice to patient")
- [x] 4.4 Update `PrescriptionBuilder` for the Prescription tab: amount column and medicine total
- [x] 4.5 Build `OutsidePrescriptionTab` (free-text drugs, no stock lookup)
- [x] 4.6 Remove `ClinicalNotesSection`
- [x] 4.7 Add `hasContent` implementations for each section for the print view (print never includes fees)

## 5. Frontend: billing redesign

- [x] 5.1 Rewrite `BillingSection` with three states driven by `calculatedAt` and `isStale` from the server
- [x] 5.2 Build empty state (item count, medicine cost, treatment charges when present, Review prescription, Confirm & Calculate)
- [x] 5.3 Build Doctor (read-only fee), optional Treatments, and Pharmacy panels with % field, quick picks (0/5/10/25/50) and per-panel net totals
- [x] 5.4 Build Total Bill Amount bar with breakdown, amount saved and the "Calculated hh:mm" badge
- [x] 5.5 Build the stale warning strip with Recalculate and struck-through old total
- [x] 5.6 Persist discount changes to the draft and recompute totals live
- [x] 5.7 Feed bill state into the action bar `canComplete`
- [x] 5.8 Show a "Treatments" line in the dispensing billing modal when the bill has a treatments charge

## 6. Verification

- [x] 6.1 Manual: fill every tab, reload — everything is restored (browser-verified: diagnosis, investigations, treatments with fee, advice, outside drug and the prescription all restored after a reload)
- [ ] 6.2 Manual: calculate, change a prescription item — stale strip appears and Complete is disabled
- [ ] 6.3 Manual: add a priced treatment after calculating — stale strip appears; edit only its notes — no change
- [ ] 6.4 Manual: verify net totals and amount saved against the example in the spec (1900 / saved 200)
- [ ] 6.5 Manual: the doctor fee cannot be edited in the UI, and `doctorFee` sent via the API is ignored
- [ ] 6.6 Manual: add outside items — bill unchanged and printed in its own section; priced treatment prints without its fee
- [x] 6.7 Manual: attempt completion with a stale bill via the API — it is rejected (verified against the API on a throwaway backend: refused when never calculated and when stale, visit stays open)
- [ ] 6.8 Manual: dispense a prescription with a priced treatment — the pharmacist bill includes the treatments line and the right grand total
