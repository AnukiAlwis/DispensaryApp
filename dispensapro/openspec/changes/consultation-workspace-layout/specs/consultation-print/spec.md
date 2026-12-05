## ADDED Requirements

### Requirement: Printable consultation summary
The system SHALL let the doctor print the current consultation from the action bar.

#### Scenario: Print opens browser print dialog
- **WHEN** the doctor clicks Print
- **THEN** pending changes are saved and the browser print dialog opens with the consultation summary

### Requirement: Patient basics on the printout
The printout SHALL show the patient's name, age, phone number and visit time.

#### Scenario: Basics shown
- **WHEN** a consultation is printed
- **THEN** the page header shows name, age, phone and visit time

#### Scenario: Missing phone or age
- **WHEN** the patient has no phone number or age recorded
- **THEN** that item is omitted or shown as "—" without breaking the layout

### Requirement: Only completed sections are printed
The printout SHALL include only the consultation sections that contain data, and SHALL omit sections the doctor left empty.

#### Scenario: Some sections empty
- **WHEN** the doctor entered a diagnosis and a prescription but no investigations, treatments or outside prescription
- **THEN** only Preliminary Diagnosis and Prescription are printed

#### Scenario: All sections empty
- **WHEN** no section has data
- **THEN** only the patient basics are printed

#### Scenario: Whitespace only
- **WHEN** a text section contains only spaces
- **THEN** it is treated as empty and not printed

### Requirement: Print layout
The printout SHALL hide application chrome (sidebar, top bar, action bar, billing amounts and tabs) and use a single-column layout.

#### Scenario: Chrome hidden
- **WHEN** the print preview is shown
- **THEN** navigation, tabs and buttons are not visible

### Requirement: Print after completion
The system SHALL let the doctor print the consultation from the completion success modal, using the saved record.

#### Scenario: Print from success modal
- **WHEN** the consultation has just been completed and the doctor clicks Print in the success modal
- **THEN** the print dialog opens with the same sections the doctor filled in

#### Scenario: Matches saved data
- **WHEN** the printout is generated after completion
- **THEN** it is built from the saved record and matches what was saved

### Requirement: Page setup and header
The printout SHALL use A4 portrait and SHALL show the clinic name above the patient basics.

#### Scenario: Clinic name shown
- **WHEN** a consultation is printed
- **THEN** the header shows the clinic (tenant) name followed by the patient name, age, phone and visit time

### Requirement: Billing amounts never printed
The consultation printout SHALL NOT show any billing amounts, including treatment fees.

#### Scenario: Treatment with a fee
- **WHEN** a treatment with a fee is printed
- **THEN** its name and notes are shown and its fee is not

### Requirement: Outside prescription on its own page
When outside prescription items exist, they SHALL be printed in a section that starts on a new page.

#### Scenario: Separate page
- **WHEN** the consultation has outside prescription items
- **THEN** the Outside Prescription section begins on a new printed page
