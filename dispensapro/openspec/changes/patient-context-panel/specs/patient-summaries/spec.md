## ADDED Requirements

### Requirement: Social Summary
The workspace SHALL provide a multi-line Social Summary box for the patient's occupation, living situation and habits, stored on the patient and auto-saved.

#### Scenario: Autosave
- **WHEN** the doctor edits the Social Summary and stops typing for 1.5 seconds
- **THEN** the text is saved to the patient record and "Auto-saves" status confirms it

#### Scenario: Persists across visits
- **WHEN** the same patient is consulted again
- **THEN** the saved Social Summary is shown

#### Scenario: Save failure
- **WHEN** an autosave fails
- **THEN** the text remains in the box and an error state with retry is shown

### Requirement: History Summary view
The History Summary SHALL show the patient's long-term medical history as a list of items, with a footer showing who last edited it and when.

#### Scenario: Items listed
- **WHEN** the history contains "Diabetes mellitus (Type 2) since 2010" and "Coronary bypass surgery, 2021" on separate lines
- **THEN** each line is displayed as a list item

#### Scenario: Editor stamp
- **WHEN** the history was last saved by Dr. John Doe on 12 Aug 2026
- **THEN** the footer reads "Last edited by Dr. John Doe · 12 Aug 2026"

#### Scenario: Empty history
- **WHEN** no history is recorded
- **THEN** an empty state "No history recorded" is shown with the Edit action

### Requirement: Any doctor in the tenant can edit
Any user with consult-edit or patient-edit permission in the patient's tenant SHALL be able to edit the History Summary, not only the treating doctor.

#### Scenario: Different doctor edits
- **WHEN** Dr. A saved the history and Dr. B (same tenant) edits and saves it
- **THEN** the save succeeds and the footer shows Dr. B

#### Scenario: Other tenant blocked
- **WHEN** a user from another tenant tries to edit the history
- **THEN** the system responds with not found

### Requirement: History Summary editing
The History Summary SHALL switch to a textarea when Edit is chosen, and Save SHALL return to view mode and stamp the editor and time.

#### Scenario: Edit and save
- **WHEN** the doctor clicks Edit, changes the text and clicks Save
- **THEN** the view mode shows the updated list and the footer shows the current user and time

#### Scenario: Cancel
- **WHEN** the doctor clicks Cancel while editing
- **THEN** the original text is restored and no edit entry is created

#### Scenario: Unchanged save
- **WHEN** the doctor saves without changing the text
- **THEN** no edit entry is created and the editor stamp is not updated

### Requirement: Concurrent edit protection
The system SHALL reject a History Summary save whose version does not match the stored version, without losing the editing doctor's text.

#### Scenario: Another doctor saved first
- **WHEN** Dr. B saves after Dr. A saved a newer version
- **THEN** the system responds `409 Conflict` with the current text, editor and time, and Dr. B's unsaved text stays in the textarea

#### Scenario: Resolve conflict
- **WHEN** Dr. B chooses Overwrite after a conflict
- **THEN** the save is retried against the latest version and succeeds, and Dr. A's text remains available in the edit history

### Requirement: History Summary edit history
Every change to the History Summary SHALL be recorded as an immutable entry (previous text, new text, editor name, time), and the card SHALL provide an "Edit history" button that opens a popup timeline of these entries.

#### Scenario: Entry created on save
- **WHEN** a doctor changes and saves the history
- **THEN** a new entry with the previous text, new text, editor and time is added

#### Scenario: Open the timeline
- **WHEN** the doctor clicks "Edit history"
- **THEN** a dialog opens with a vertical timeline, newest first, showing each editor's name, date, time and a "+n / −m lines" summary

#### Scenario: See what changed
- **WHEN** the doctor expands an entry
- **THEN** added lines are shown in green and removed lines in red

#### Scenario: First entry
- **WHEN** the history was saved for the first time
- **THEN** that entry is labelled "Created" and shows all lines as added

#### Scenario: Button shows count
- **WHEN** the history has 4 recorded edits
- **THEN** the button reads "Edit history (4)", and with none it is disabled

#### Scenario: Paging
- **WHEN** more than 20 entries exist
- **THEN** a "Load more" action loads older entries

#### Scenario: Entries cannot be changed
- **WHEN** any client attempts to modify or delete an edit entry
- **THEN** no such operation is available

#### Scenario: Editor name kept
- **WHEN** an editor is later renamed or deactivated
- **THEN** earlier entries still show the name recorded at the time

### Requirement: Summaries API
The system SHALL provide a partial update endpoint for allergies, social summary and history summary that does not modify other patient fields.

#### Scenario: Partial update
- **WHEN** a client sends only `socialSummary`
- **THEN** that field is updated and name, contact and other fields are unchanged

#### Scenario: History audit
- **WHEN** `historySummary` is changed
- **THEN** the server records an edit entry for the current user and increments `historySummaryVersion`

#### Scenario: Tenant isolation
- **WHEN** a client updates a patient belonging to another tenant
- **THEN** the system responds with not found
