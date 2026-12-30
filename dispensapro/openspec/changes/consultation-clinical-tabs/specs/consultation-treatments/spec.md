## ADDED Requirements

### Requirement: Clinic treatments list
The Treatments tab SHALL let the doctor record procedures given at the clinic, each with a name, notes and an optional fee, and allow editing and removing them.

#### Scenario: Add treatment without a fee
- **WHEN** the doctor adds "Wound dressing" with notes "povidone iodine" and leaves the fee empty
- **THEN** it appears in the treatments list with no charge

#### Scenario: Add treatment with a fee
- **WHEN** the doctor adds "Nebulisation" with fee 600.00
- **THEN** it appears in the list with LKR 600.00 and a treatments total is shown

#### Scenario: Remove treatment
- **WHEN** the doctor removes a treatment
- **THEN** it is removed and the change is saved

### Requirement: Treatment fee validation
A treatment fee SHALL be optional, not negative and limited to two decimal places.

#### Scenario: Negative fee
- **WHEN** the doctor enters -50
- **THEN** the fee is rejected with an error and the treatment is not saved with that fee

#### Scenario: Too many decimals
- **WHEN** the doctor enters 100.555
- **THEN** the entry is rejected or rounded to two decimals with a visible message

#### Scenario: Zero fee
- **WHEN** the fee is 0 or empty
- **THEN** the treatment is not billed

### Requirement: Priced treatments are billed
Treatments with a fee greater than zero SHALL be included in the bill as a treatments charge, and SHALL be shown in the Treatments tab as a running total.

#### Scenario: Running total
- **WHEN** treatments have fees 600.00 and 250.00
- **THEN** the tab shows a treatments total of LKR 850.00

#### Scenario: Unpriced treatments ignored by billing
- **WHEN** only treatments without fees exist
- **THEN** the bill has no treatments charge and no Treatments panel appears

#### Scenario: Changing a fee marks the bill stale
- **WHEN** a treatment fee is added, changed, or a priced treatment is added or removed after the bill was calculated
- **THEN** the bill is flagged as changed and, if it was already calculated and is still due, recalculated straight away

#### Scenario: Editing notes does not mark the bill stale
- **WHEN** only a treatment's notes change
- **THEN** the bill state is unchanged

### Requirement: Advice to patient
The tab SHALL provide an "Advice to patient" text box that is not billed and is saved with the draft.

#### Scenario: Save advice
- **WHEN** the doctor enters "Avoid spicy food. Review in 2 weeks."
- **THEN** it is autosaved and restored on resume

### Requirement: Treatments persisted and displayed
Treatments and advice SHALL be saved with the visit, shown in history detail when present, and printed only when present. Fees SHALL NOT be printed.

#### Scenario: No treatments
- **WHEN** neither treatments nor advice exist
- **THEN** the Treatments section is absent from the printout

#### Scenario: Fees hidden on print
- **WHEN** a priced treatment is printed
- **THEN** its name and notes are shown without the fee
