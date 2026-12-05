## ADDED Requirements

### Requirement: Two-column workspace
The consultation page SHALL show a left column (patient information, Current Consultation, Billing & Discounts, action bar) and a right column (patient context) while a consultation is active.

#### Scenario: Wide layout
- **WHEN** the workspace content width is 1100px or more
- **THEN** the left and right columns are shown side by side

#### Scenario: Narrow layout
- **WHEN** the workspace content width is below 1100px
- **THEN** the right column is shown below the left column in a single column

### Requirement: Folder-style consultation tabs
The Current Consultation panel SHALL provide five numbered tabs in this order: Preliminary Diagnosis, Investigations, Treatments, Prescription, Outside Prescription, each with an outline icon.

#### Scenario: Active tab appearance
- **WHEN** a tab is active
- **THEN** it is shown on the panel surface with a brand outline and brand label, open at the bottom so it joins the panel

#### Scenario: Free navigation
- **WHEN** the doctor clicks any tab
- **THEN** that tab opens regardless of the order or completeness of other tabs

#### Scenario: Keyboard navigation
- **WHEN** focus is on a tab and the doctor presses the left or right arrow key
- **THEN** focus and selection move to the previous or next tab

### Requirement: Tab state preserved
The workspace SHALL keep each tab's content when the doctor switches tabs.

#### Scenario: Switch away and back
- **WHEN** the doctor types in a tab, opens another tab, and returns
- **THEN** the typed content is still present

### Requirement: Step navigation footer
The panel footer SHALL show Previous, "Step n of 5" and Next controls.

#### Scenario: First tab
- **WHEN** the first tab is active
- **THEN** Previous is disabled and the footer shows "Step 1 of 5"

#### Scenario: Last tab
- **WHEN** the last tab is active
- **THEN** Next is disabled and the footer shows "Step 5 of 5"

#### Scenario: Next moves forward
- **WHEN** the doctor clicks Next on tab n
- **THEN** tab n+1 opens and the footer updates

### Requirement: Action bar
The workspace SHALL show an action bar with Print, Save draft and Complete consultation.

#### Scenario: Complete disabled until billed
- **WHEN** the bill has not been calculated, or the prescription changed after calculation
- **THEN** Complete consultation is disabled and a helper message explains what is needed

#### Scenario: Complete enabled
- **WHEN** the bill is calculated and up to date and no save is pending or failed
- **THEN** Complete consultation is enabled

### Requirement: Page header copy
The page SHALL show the title "Doctor Consultation Workspace" with the subtitle "Review the patient, record this consultation, and complete it."

#### Scenario: Active consultation header
- **WHEN** a consultation is active
- **THEN** the new subtitle is shown together with the draft saved indicator
