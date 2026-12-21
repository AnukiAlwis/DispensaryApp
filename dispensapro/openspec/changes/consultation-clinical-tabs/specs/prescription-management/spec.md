## ADDED Requirements

### Requirement: Prescription tab table
The Prescription tab SHALL list in-house drugs with drug, dose, frequency, days, quantity and amount per row, and SHALL show the medicine total.

#### Scenario: Row amount
- **WHEN** an item has quantity 14 and unit price LKR 5.00
- **THEN** its amount shows LKR 70.00

#### Scenario: Medicine total
- **WHEN** the prescription has several items
- **THEN** the medicine total equals the sum of row amounts

#### Scenario: Changing an item marks the bill stale
- **WHEN** an item is added, edited or removed after the bill was calculated
- **THEN** the bill is flagged as changed and, if it was already calculated and is still due, recalculated straight away

#### Scenario: Existing stock validation kept
- **WHEN** the doctor adds a drug whose requested quantity exceeds available stock
- **THEN** the existing stock validation message is shown and the item is not added
