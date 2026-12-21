## ADDED Requirements

### Requirement: Not calculated state
When the bill has not been calculated, Billing & Discounts SHALL show an empty state with the prescription item count, the medicine cost and (when present) the treatment charges, a Review prescription button and a Confirm Prescription & Calculate Bill button.

#### Scenario: Empty state
- **WHEN** the prescription has 3 items costing LKR 171.00 and no bill is calculated
- **THEN** the panel shows "Bill not calculated yet", "Prescription 3 items", "Medicine cost LKR 171.00" and both buttons

#### Scenario: Treatment charges shown
- **WHEN** priced treatments total LKR 600.00 and no bill is calculated
- **THEN** the empty state also shows "Treatments LKR 600.00"

#### Scenario: Review prescription
- **WHEN** the doctor clicks Review prescription
- **THEN** the Prescription tab opens

#### Scenario: Calculate
- **WHEN** the doctor clicks Confirm Prescription & Calculate Bill
- **THEN** the bill is calculated on the server and the Calculated state is shown

#### Scenario: No prescription items
- **WHEN** the prescription has no items
- **THEN** calculation is still allowed with a medicine cost of LKR 0.00 and the doctor fee only (plus any treatment charges)

### Requirement: Calculated state
When calculated, the panel SHALL show a Doctor panel (read-only doctor fee, discount %), a Treatments panel only when a treatments charge exists (read-only charge, discount %), and a Pharmacy panel (read-only medicine cost, discount %) side by side, each with its own net total, plus a Total Bill Amount bar.

#### Scenario: Panels without treatments
- **WHEN** the bill is calculated and there is no treatments charge
- **THEN** the Doctor and Pharmacy panels and the Total Bill Amount bar are shown, and no Treatments panel

#### Scenario: Panels with treatments
- **WHEN** the bill is calculated and priced treatments total LKR 600.00
- **THEN** the Doctor, Treatments and Pharmacy panels are shown

#### Scenario: Header badge
- **WHEN** the bill was calculated at 22:15
- **THEN** the header badge reads "Calculated 22:15"

#### Scenario: Net totals
- **WHEN** doctor fee is 1000 with 10% discount, treatments are 600 with 0% discount and medicine cost is 500 with 20% discount
- **THEN** the Doctor net is 900, the Treatments net is 600, the Pharmacy net is 400, the total is 1900 and the amount saved is 200

#### Scenario: Total breakdown
- **WHEN** the total bar is shown
- **THEN** it displays the total in LKR with the doctor, treatments (when present) and pharmacy breakdown and the amount saved

### Requirement: Doctor fee is read-only
The doctor fee SHALL be taken from the doctor's profile when the bill is created and SHALL NOT be editable in the consultation or through the billing API.

#### Scenario: Read-only display
- **WHEN** the Doctor panel is shown
- **THEN** the fee is displayed as plain read-only text with no input

#### Scenario: API ignores fee changes
- **WHEN** a client sends a `doctorFee` value in a discount update
- **THEN** the fee is unchanged and only the discount percentages are applied

#### Scenario: Profile change affects later bills only
- **WHEN** a doctor's profile charge is changed after a bill exists
- **THEN** the existing bill's fee is unchanged

### Requirement: Discount inputs
Each panel SHALL have a percentage field and quick-pick buttons, and values SHALL be limited to 0–100.

#### Scenario: Quick pick
- **WHEN** the doctor clicks the "10%" quick pick on the Pharmacy panel
- **THEN** the pharmacy discount becomes 10 and the net and total update immediately

#### Scenario: Out of range
- **WHEN** the doctor enters 150
- **THEN** the value is rejected or clamped to 100 and an error is shown

#### Scenario: Permission
- **WHEN** the user lacks the discounts permission
- **THEN** discount fields and quick picks are read-only

#### Scenario: Discounts persisted
- **WHEN** the doctor changes a discount
- **THEN** it is saved to the draft and restored on reload

### Requirement: Needs recalculation state
Once the bill has been calculated, a change to the prescription or to a billed treatment SHALL recalculate the bill automatically on the server (only while the bill is still due; paid and void bills are never recalculated), keeping the discounts, and the panel SHALL tell the doctor in plain words that the bill was updated. If the bill is still found out of date (for example the automatic recalculation failed, or the change came from somewhere that does not recalculate), the panel SHALL show a warning strip with a Recalculate action and strike through the previous total. The first calculation stays the doctor's deliberate step ("Confirm Prescription & Calculate Bill").

#### Scenario: Medicine added after calculation
- **WHEN** a medicine is added after the bill was calculated
- **THEN** the bill is recalculated straight away, the new total includes the medicine, the discounts are kept, the badge shows the new time, and a notice says "Bill updated to include the new medicine. Discounts were kept."

#### Scenario: Treatment fee changed after calculation
- **WHEN** a priced treatment is added, removed or its fee changes after calculation
- **THEN** the bill is recalculated straight away and a notice says "Bill updated to include the treatment change. Discounts were kept."

#### Scenario: Bill not yet calculated
- **WHEN** a medicine or treatment is added before the first calculation
- **THEN** the bill is not calculated automatically; the doctor still uses "Confirm Prescription & Calculate Bill"

#### Scenario: Still out of date
- **WHEN** the bill is out of date after a change
- **THEN** a warning strip appears, the old total is struck through, Complete is disabled, and Recalculate brings it up to date

#### Scenario: Survives reload
- **WHEN** the page is reloaded while the bill is stale
- **THEN** the stale state is still shown

### Requirement: Complete requires a current bill
The system SHALL allow completion only when the bill is calculated and not stale, in both the UI and the completion endpoint.

#### Scenario: UI blocked
- **WHEN** the bill is not calculated or is stale
- **THEN** Complete consultation is disabled

#### Scenario: Server rejects
- **WHEN** a completion request arrives for a missing, uncalculated or stale bill
- **THEN** the server rejects it and the visit remains open

### Requirement: Dispensing keeps treatment charges
Recalculating the bill after dispensing SHALL preserve the treatment charge and its discount in the grand total.

#### Scenario: Grand total after dispense
- **WHEN** a prescription with a treatments charge is dispensed and the bill is recalculated from dispensed quantities
- **THEN** the grand total still includes the treatments net amount

#### Scenario: Pharmacist view
- **WHEN** the dispensing billing modal shows a bill with a treatments charge
- **THEN** a "Treatments" line with its net amount is shown
