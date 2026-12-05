## ADDED Requirements

### Requirement: Patient information header
The patient card SHALL show a header with the patient's avatar initials, the label "CURRENTLY CONSULTING" with a live indicator, the patient's full name and a Queue pill with the queue number.

#### Scenario: Header content
- **WHEN** a consultation is active for patient "Anuki Alwis" in queue 1
- **THEN** the header shows initials "AA", the live indicator, the name and "Queue #1"

### Requirement: Patient facts grid
The card SHALL show a 4-column grid with Patient ID, Age, Gender, Phone, Booking, Visits, Last visit and Allergies.

#### Scenario: Facts displayed
- **WHEN** the card is shown
- **THEN** all eight facts appear, with Booking as the queue booking date and time and Visits as the number of previous visits

#### Scenario: Missing values
- **WHEN** a value (for example phone or last visit) is not available
- **THEN** the cell shows "—" and the grid layout is unchanged

#### Scenario: First visit
- **WHEN** the patient has no previous visits
- **THEN** Visits shows "0 previous" and Last visit shows "—"

### Requirement: Three-state allergy status
Each patient SHALL have an allergy status of *Not yet asked*, *No known allergies* or *Has allergies*, defaulting to *Not yet asked*, and the Allergies cell SHALL render each state distinctly.

#### Scenario: Has allergies
- **WHEN** the status is *Has allergies* and the list contains "Penicillin" and "Sulfa drugs"
- **THEN** each allergy is shown as its own warning-coloured badge

#### Scenario: No known allergies
- **WHEN** the status is *No known allergies*
- **THEN** the cell shows a neutral "No known allergies" chip with a check icon and no warning badge

#### Scenario: Not yet asked
- **WHEN** the status is *Not yet asked* (including every existing patient)
- **THEN** the cell shows an amber-outlined "Not yet asked" chip with a "Record" action

#### Scenario: Never inferred
- **WHEN** the allergy list is empty and the status is *Not yet asked*
- **THEN** the card does NOT show "No known allergies"

### Requirement: Allergies are recordable
The system SHALL allow the allergy status and list to be recorded and changed from the consultation card and from the patient form, stored with the patient.

#### Scenario: Record from the consultation card
- **WHEN** the doctor clicks "Record", selects *Has allergies*, enters "Penicillin" and saves
- **THEN** the card immediately shows the "Penicillin" warning badge and the change is saved to the patient

#### Scenario: Record from the patient form
- **WHEN** staff set *No known allergies* in the patient form and save
- **THEN** the consultation card for that patient shows "No known allergies"

#### Scenario: List required for Has allergies
- **WHEN** the status *Has allergies* is chosen but the list is empty
- **THEN** saving is rejected with a message asking for at least one allergy

#### Scenario: List cleared for other states
- **WHEN** the status is changed from *Has allergies* to *No known allergies*
- **THEN** the stored allergy list is cleared

#### Scenario: Allergy changes are logged
- **WHEN** the allergy status or list changes
- **THEN** an audit entry with the previous value, new value, editor and time is recorded
