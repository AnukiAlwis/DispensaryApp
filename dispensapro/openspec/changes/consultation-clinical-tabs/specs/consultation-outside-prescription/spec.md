## ADDED Requirements

### Requirement: Outside prescription items
The Outside Prescription tab SHALL let the doctor list drugs the patient will buy elsewhere, each with drug name, dose, frequency, days and notes.

#### Scenario: Add outside drug
- **WHEN** the doctor adds "Cetirizine 10 mg", dose "1 tab", frequency "Nocte", days 5
- **THEN** the item appears in the outside prescription list

#### Scenario: Edit and remove
- **WHEN** the doctor edits or removes an item
- **THEN** the list updates and the change is saved

#### Scenario: Free-text drug
- **WHEN** the drug is not in the pharmacy stock
- **THEN** it can still be entered as free text

### Requirement: Not billed and no stock effect
Outside prescription items SHALL NOT be included in the bill and SHALL NOT reserve or deduct pharmacy stock.

#### Scenario: Bill unaffected
- **WHEN** outside items are added
- **THEN** the medicine cost and bill state are unchanged

### Requirement: Printed separately
Outside prescription items SHALL be printed as their own section, separate from the in-house prescription, only when at least one item exists.

#### Scenario: Printed section
- **WHEN** the consultation has outside items and is printed
- **THEN** a separate "Outside Prescription" section lists them

#### Scenario: None entered
- **WHEN** there are no outside items
- **THEN** no Outside Prescription section is printed

### Requirement: Outside prescription persisted
Items SHALL be saved with the visit and restored on resume.

#### Scenario: Reload
- **WHEN** the page is reloaded mid-consultation
- **THEN** the same outside items are shown
