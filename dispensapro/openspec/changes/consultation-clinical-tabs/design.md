## Context

- Prescription items are saved immediately through `prescriptionService.addItem`; stock is validated in the builder. Billing is computed server-side (`BillServiceImpl`), with `doctorDiscountPct`/`pharmacyDiscountPct` and final amounts on `Bill`. The doctor fee is snapshotted onto the bill at creation from the doctor's profile (`User.doctorCharge`).
- `BillLineItem` is medicine-only (`medicine_id` is not null), so treatment charges cannot be stored as line items; they live on the bill as a subtotal and are itemised from `VisitTreatment` rows.
- `BillingSection` currently shows fields in one block and a Recalculate button; "calculated" state is held in component state and reset via `billingResetKey` when the prescription changes.
- The draft record (`visit_consultation`) from `consultation-draft-persistence` holds scalar fields.
- The `DISCOUNTS_ADD` permission already exists.

## Goals / Non-Goals

**Goals:**
- Structured, persisted sections for diagnosis, investigations, treatments and outside prescription.
- Treatments with an optional fee that is billed.
- Billing UI that reflects exactly three states, driven by server data rather than component state.
- Doctor fee fixed (not editable in the consultation); discounts adjustable.
- Complete impossible while the bill is missing or stale.

**Non-Goals:**
- Quick-pick chips for diagnosis or investigations. Free text only now; a word auto-suggest mechanism will be a separate later change (inputs are built on a single `TextField` wrapper so suggestions can be added without touching each tab).
- Billing investigations.
- Stock deduction or dispensing for outside prescriptions.
- Drug-interaction checks.
- Template management / treatment price catalogue (the doctor types the fee per treatment; a catalogue can follow).

## Decisions

**1. Relational child tables per section.**
`visit_investigation(visitId, test, notes, sortOrder)`, `visit_treatment(visitId, name, notes, fee, sortOrder)`, `outside_prescription_item(visitId, drug, dose, frequency, days, notes, sortOrder)`. Advice to patient and diagnosis fields stay on `visit_consultation`. Alternative: JSON columns. Rejected: harder to print, query in history and validate.

**2. Replace-list save semantics.**
Each list is saved as a whole: `PUT /visits/{id}/investigations` with the full array (same for treatments and outside prescription). Server diffs and replaces in one transaction, guarded by the draft `version`. This makes autosave idempotent and avoids per-row races. Alternative: per-row POST/PUT/DELETE. Rejected for these small lists: more requests and ordering issues; the prescription (with stock rules) keeps its per-item API.

**3. No quick-pick chips; plain free-text inputs.**
Diagnosis fields are three text areas; investigations are added by typing a test name; treatments by typing a name. Duplicate investigation names (case-insensitive) are flagged inline but allowed. All text inputs go through a shared `ClinicalTextField` wrapper so a later auto-suggest feature can be added in one place.

**4. Treatment fee is optional and billed.**
`VisitTreatment.fee` is `DECIMAL(10,2)`, nullable, `>= 0`. Empty or `0` means no charge. `treatmentTotal` = sum of fees. Alternative: a fee required on every treatment. Rejected: many treatments are free. Alternative: fold treatment charges into the Doctor panel. Rejected: the clinic wants to discount treatments separately from the consultation fee, and a separate panel keeps the bill explainable.

**5. Billing totals and panels.**
Doctor net = fee − fee × doctorDiscountPct/100; Treatments net = treatmentTotal − treatmentTotal × treatmentDiscountPct/100; Pharmacy net = medicine cost − cost × pharmacyDiscountPct/100; total = sum of the nets; saved = sum of the three discounts. The **Treatments panel only appears in the Calculated state when `treatmentTotal > 0`**, so clinics that don't charge for treatments see the same two-panel layout as before. Discount inputs plus quick picks (0, 5, 10, 25, 50); values clamped 0–100. Discount changes save to the draft immediately (so they persist) and recompute the displayed nets live. The server remains authoritative at completion. All three discount fields require `DISCOUNTS_ADD`.

**6. Doctor fee is read-only.**
The Doctor panel shows the fee as a read-only value taken from the doctor's profile (`doctorCharge`) snapshotted onto the bill when it is created. The discount API accepts only discount percentages; any `doctorFee` value sent by a client is ignored, so the fee cannot be changed through the consultation or the API. Changing a doctor's profile charge affects only bills created afterwards.

**7. Stale bill detection on the server.**
Add `calculatedAt` to `Bill` and `billingInputsChangedAt` to `Visit`. `billingInputsChangedAt` is bumped (in the same transaction) whenever a real change is made to the prescription items or to the billed treatments (an item add/edit/remove, a fee change, or adding/removing a treatment that has a fee). Treatment edits that don't touch a fee (notes, or an unpriced treatment) don't bump it. The bill response includes `isStale = billingInputsChangedAt > calculatedAt`. The UI derives its three states from `calculatedAt` (null → not calculated) and `isStale`. This survives reload and multi-device, unlike `billingResetKey`. Alternative: client-side flag. Rejected: lost on reload, violates the no-data-loss goal.

**8. Completion guard in both layers.**
UI disables Complete via `canComplete`. The completion endpoint also rejects if the bill is missing, not calculated or stale (`409`/validation error), so a stale client cannot bypass it.

**9. Outside prescription is separate from billing and stock.**
Stored independently, never included in `Bill` or stock reservations, and rendered as its own section in the print view ("printed separately").

**10. Existing dispensing flow keeps working.**
`BillServiceImpl.calculateAndPersist` recomputes medicine totals from actually dispensed quantities. It must keep the treatment component (`treatmentTotalFinal`) in `grandTotal` and must not recompute or reset the treatment discount. The pharmacist's billing modal shows a "Treatments" line when `treatmentTotal > 0`. Sequencing: the unchecked tasks in `prescription-dispensing-workflow` are manual/end-to-end verification, so they do not block this work, but the dispense bill totals test should be re-run after this change.

## Risks / Trade-offs

- [Replace-list overwriting concurrent edits] → draft `version` check; single doctor per visit.
- [Stale detection false positives, e.g. touching an item without changing it] → bump `billingInputsChangedAt` only on real changes (compare before/after).
- [Large list autosave payloads] → lists are small (tens of rows); acceptable.
- [Fee typed wrongly with no catalogue] → fee is visible in the Calculated state's Treatments panel before completion; a price catalogue can follow.
- [Dispense recalculation dropping treatments] → covered by task 2.7 and a regression test.
- [Free text now, no suggestions] → intended; `ClinicalTextField` is the seam for the later auto-suggest change.

## Migration Plan

1. Add new tables, `Bill.calculatedAt`, `Bill.treatment*` (nullable, null treated as 0), `Visit.billingInputsChangedAt` and `VisitConsultation.treatmentDiscountPct` (Hibernate auto-creates).
2. Existing open bills have null `calculatedAt` and appear as "not calculated" until recalculated — safe default.
3. Deploy backend, then frontend.
4. Rollback: UI revert; new tables and columns remain unused.

## Open Questions

- None blocking. A treatment price catalogue and a suggestion mechanism for text fields are planned as later changes.
