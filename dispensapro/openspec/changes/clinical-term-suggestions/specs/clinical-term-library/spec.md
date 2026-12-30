## ADDED Requirements

### Requirement: Per-clinic Symptoms and Diseases lists
Each tenant SHALL have its own Symptoms list and Diseases list. Users SHALL only see and change their own tenant's lists.

#### Scenario: Shared within the clinic
- **WHEN** Dr A adds "Chest tightness" to Symptoms in clinic HMA001
- **THEN** Dr B in HMA001 gets "Chest tightness" as a suggestion

#### Scenario: Isolated between clinics
- **WHEN** a word is added in clinic HMA001
- **THEN** users of any other clinic never see it, and requests for another clinic's word are answered as not found

### Requirement: Word rules
A word SHALL be stored trimmed, be 1 to 255 characters long and be unique within its tenant and list, ignoring case. The same word MAY exist in both lists.

#### Scenario: Duplicate rejected
- **WHEN** "Headache" is in Symptoms and a user adds "headache " to Symptoms
- **THEN** the add is rejected with the message that the word is already in the list

#### Scenario: Same word in both lists
- **WHEN** "Migraine" is in Diseases and a user adds "Migraine" to Symptoms
- **THEN** it is added

#### Scenario: Blank or too long
- **WHEN** a user adds a blank word or one longer than 255 characters
- **THEN** the add is rejected with a validation message

### Requirement: Starter list
The system SHALL give each tenant a starter Symptoms list and Diseases list exactly once, the first time the lists are set up for that tenant (existing tenants on the next startup, new tenants when created). The starter words SHALL come from files in the application, so the approved list can be replaced without code changes.

#### Scenario: Existing clinic gets the starter list
- **WHEN** the application starts and clinic HMA001 has never received the starter list
- **THEN** all starter words are added to HMA001's lists

#### Scenario: Deleted words stay deleted
- **WHEN** a clinic deleted a starter word and the application restarts
- **THEN** the word is not added back

#### Scenario: Words added by the clinic are kept
- **WHEN** the starter list is applied to a clinic that already has some words of its own
- **THEN** existing words are kept and starter words already present (ignoring case) are skipped

### Requirement: Settings page
The system SHALL provide a Settings page, reached from a new "Settings" item in the side menu, with a "Clinical terms" section that shows the Symptoms and Diseases lists on separate tabs, each with its word count. The menu item and page SHALL be available only to users with `CLINICAL_TERMS_MANAGE`.

#### Scenario: Doctor opens Settings
- **WHEN** a doctor clicks Settings in the side menu
- **THEN** the Clinical terms section opens with the Symptoms tab selected, listing the words alphabetically with the count

#### Scenario: Not available to other roles
- **WHEN** a nurse or pharmacist signs in
- **THEN** there is no Settings menu item, and opening `/settings` directly shows the access-denied page

### Requirement: Search the list
The Clinical terms section SHALL have a search box that filters the shown list by the typed text, ignoring case.

#### Scenario: Search
- **WHEN** the user types "head" on the Symptoms tab
- **THEN** only symptoms containing "head" are shown

### Requirement: Add, edit and delete words
Users with `CLINICAL_TERMS_MANAGE` SHALL be able to add a word, edit a word's text and delete a word on the Settings page. Edits and deletes SHALL apply to suggestions only; text already saved in consultations and patient records SHALL NOT change.

#### Scenario: Add
- **WHEN** a doctor adds "Night sweats" on the Symptoms tab
- **THEN** it appears in the list and is suggested in the symptom boxes

#### Scenario: Edit
- **WHEN** a doctor changes "Diabetis" to "Diabetes mellitus" on the Diseases tab
- **THEN** the list shows "Diabetes mellitus", suggestions use the new text, and earlier notes that contain "Diabetis" are unchanged

#### Scenario: Edit to a duplicate
- **WHEN** a doctor edits a word so it matches another word in the same list (ignoring case)
- **THEN** the edit is rejected with the message that the word is already in the list

#### Scenario: Delete
- **WHEN** a doctor deletes "Night sweats" and confirms
- **THEN** it is removed from the list and is no longer suggested, and earlier notes are unchanged

### Requirement: Add many words at once
The Settings page SHALL let users paste several words, separated by commas or new lines (both may be mixed), and add them to the selected list in one step. Surrounding spaces SHALL be trimmed and empty entries ignored without being counted. Words already in the list (ignoring case, including repeats within the pasted text) SHALL be skipped, and the result SHALL say how many were added and how many were skipped. A word cannot contain a comma.

#### Scenario: Paste a comma-separated list
- **WHEN** a doctor pastes "Fever, Cough, fever, Headache," into Symptoms where "Headache" already exists
- **THEN** "Fever" and "Cough" are added, and the message says 2 added and 2 skipped

#### Scenario: Paste one word per line
- **WHEN** a doctor pastes "Fever\nCough\n\nHeadache" into Symptoms where "Headache" already exists
- **THEN** "Fever" and "Cough" are added, and the message says 2 added and 1 skipped

#### Scenario: Invalid word
- **WHEN** one pasted word is longer than 255 characters
- **THEN** that word is skipped and counted as skipped, and the other words are still added

### Requirement: Who changed a word
The system SHALL record who added a word and when, and who last changed it and when, and show this on the Settings page.

#### Scenario: Show the author
- **WHEN** a doctor views a word added by Dr John Doe on 20 Dec 2026
- **THEN** the row shows "Added by Dr John Doe · 20 Dec 2026"

### Requirement: Permission to manage words
The system SHALL add the permission `CLINICAL_TERMS_MANAGE`, grant it to the doctor and admin roles, and require it for adding, editing and deleting words (on the Settings page and through quick add). Reading the lists for suggestions SHALL require `CONSULT_VIEW` or `PATIENT_VIEW`.

#### Scenario: Doctor and admin can manage
- **WHEN** a doctor or an admin adds, edits or deletes a word
- **THEN** the change is saved

#### Scenario: Others cannot manage
- **WHEN** a user without `CLINICAL_TERMS_MANAGE` sends a request to add, edit or delete a word
- **THEN** the request is refused with 403 and nothing changes

#### Scenario: Permission reaches the UI
- **WHEN** a doctor signs in
- **THEN** the login response includes `CLINICAL_TERMS_MANAGE`, so the Settings menu item and quick add are shown
