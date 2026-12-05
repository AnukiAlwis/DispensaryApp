## ADDED Requirements

### Requirement: Preliminary Diagnosis fields
The Preliminary Diagnosis tab SHALL provide free-text fields for presenting complaint, examination findings and working diagnosis, saved with the consultation draft.

#### Scenario: Enter diagnosis details
- **WHEN** the doctor fills in the three fields
- **THEN** they are autosaved and restored when the consultation is reopened

#### Scenario: All optional
- **WHEN** the doctor leaves a field empty
- **THEN** the consultation can still be completed

#### Scenario: No quick-pick chips
- **WHEN** the Preliminary Diagnosis tab is shown
- **THEN** there are no diagnosis chips or "+ Add" chip, only the text fields

### Requirement: Diagnosis shown in history and print
The working diagnosis SHALL appear in the visit history summary line and in the printout when it is not empty.

#### Scenario: History line
- **WHEN** a completed visit has working diagnosis "Acute gastritis"
- **THEN** the timeline item shows it beside the doctor name
