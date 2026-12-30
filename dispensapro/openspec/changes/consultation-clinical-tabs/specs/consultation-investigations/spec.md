## ADDED Requirements

### Requirement: Investigation table
The Investigations tab SHALL show a table of tests with a notes field for each, and SHALL allow adding a test by typing its name, editing and removing rows.

#### Scenario: Add test
- **WHEN** the doctor adds a test named "Throat swab" with notes "culture"
- **THEN** the row appears in the table

#### Scenario: Remove row
- **WHEN** the doctor removes a row
- **THEN** it disappears and the change is saved

#### Scenario: Empty state
- **WHEN** no investigations exist
- **THEN** the table shows an empty message

#### Scenario: No quick-pick chips
- **WHEN** the Investigations tab is shown
- **THEN** there are no quick-pick chips

#### Scenario: Duplicate name flagged
- **WHEN** the doctor adds a test whose name already exists in the table (ignoring case)
- **THEN** an inline warning is shown but the row can still be added

### Requirement: Investigations persisted
The system SHALL save the full list of investigations with the visit and restore it on resume.

#### Scenario: Save and restore
- **WHEN** the doctor adds investigations and reloads the page
- **THEN** the same rows are shown

#### Scenario: Order preserved
- **WHEN** rows are saved in a given order
- **THEN** they are returned in the same order

### Requirement: Investigations shown in history and print
Saved investigations SHALL appear in the visit history detail and in the printout when at least one exists.

#### Scenario: Omitted when empty
- **WHEN** a visit has no investigations
- **THEN** the Investigations section is absent from history detail and from the printout
