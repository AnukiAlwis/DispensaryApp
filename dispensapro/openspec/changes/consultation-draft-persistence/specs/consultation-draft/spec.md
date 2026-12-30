## ADDED Requirements

### Requirement: Consultation draft record
The system SHALL store one consultation draft per visit containing presenting complaint, examination findings, working diagnosis, advice to patient, doctor discount percentage and pharmacy discount percentage, scoped to the tenant.

#### Scenario: Draft created on first read
- **WHEN** a client requests `GET /visits/{visitId}/consultation` for a visit with no saved draft
- **THEN** the system returns an empty draft with `version` 0 and does not fail

#### Scenario: Draft is isolated by tenant
- **WHEN** a client from another tenant requests the draft for a visit it does not own
- **THEN** the system responds with not found

### Requirement: Partial draft updates
The system SHALL accept `PUT /visits/{visitId}/consultation` with any subset of draft fields and SHALL update only the fields provided.

#### Scenario: Update one field
- **WHEN** the client sends only `workingDiagnosis`
- **THEN** that field is saved and all other fields keep their previous values

#### Scenario: Update closed visit rejected
- **WHEN** the client sends an update for a visit that is `CLOSED` or `CANCELLED`
- **THEN** the system rejects the request and the draft is unchanged

### Requirement: Optimistic concurrency
The system SHALL reject a draft update whose `version` does not match the stored version.

#### Scenario: Stale version
- **WHEN** a client submits an update with an older `version` than stored
- **THEN** the system responds `409 Conflict` and returns the current draft

#### Scenario: Version increments
- **WHEN** an update succeeds
- **THEN** the response contains the incremented `version` and `updatedAt`

### Requirement: Autosave
The frontend SHALL save draft changes automatically after the doctor stops editing, when switching tabs, and when the page is hidden or closed, and SHALL show the last saved time.

#### Scenario: Save after typing stops
- **WHEN** the doctor edits a field and stops typing for 1.5 seconds
- **THEN** the change is saved and the indicator shows "Draft saved hh:mm"

#### Scenario: Save on tab switch
- **WHEN** the doctor switches consultation tabs with unsaved changes
- **THEN** pending changes are saved before or while the new tab opens and no data is lost

#### Scenario: Save failure
- **WHEN** a save fails
- **THEN** the system retries, shows a "Not saved" state with a retry action, and keeps the unsaved values in the form

### Requirement: Manual save draft
The workspace SHALL provide a Save draft action that immediately saves all pending changes.

#### Scenario: Save draft clicked
- **WHEN** the doctor clicks Save draft
- **THEN** all pending changes are sent, and the indicator updates to the new saved time

### Requirement: Resume from the database
The system SHALL restore an in-progress consultation, including all draft fields, prescription items, bill state and discounts, from the database when the doctor opens the consultation page.

#### Scenario: Reload during consultation
- **WHEN** the doctor reloads the browser while a queue entry is `IN_PROGRESS`
- **THEN** the same patient and all saved fields are shown

#### Scenario: Different device or browser
- **WHEN** the doctor logs in on another browser with an `IN_PROGRESS` consultation
- **THEN** the consultation opens with the saved data

#### Scenario: No time limit
- **WHEN** an `IN_PROGRESS` consultation has been open for more than 90 minutes
- **THEN** it is still resumable and is not discarded

### Requirement: Completion uses the saved draft
The system SHALL complete a consultation from the saved draft after flushing pending changes, and SHALL NOT complete while a save is pending or failed.

#### Scenario: Complete with pending edits
- **WHEN** the doctor clicks Complete with unsaved edits
- **THEN** the edits are saved first, then completion proceeds using the saved draft

#### Scenario: Complete blocked by failed save
- **WHEN** the last save failed
- **THEN** Complete is blocked and the doctor is told to retry saving

### Requirement: Draft lifecycle
The system SHALL track each draft as `ACTIVE`, `COMPLETED` or `ABANDONED`.

#### Scenario: Active on creation
- **WHEN** a draft is first saved for an open visit
- **THEN** its status is `ACTIVE`

#### Scenario: Completed with the visit
- **WHEN** the consultation is completed
- **THEN** the draft status becomes `COMPLETED` and the draft becomes read-only

#### Scenario: Abandoned on cancel
- **WHEN** the visit or its queue entry is cancelled while a draft exists
- **THEN** the draft status becomes `ABANDONED`, `abandonedAt` is recorded and no draft data is deleted

#### Scenario: Abandoned draft is read-only
- **WHEN** a client sends `PUT` for an `ABANDONED` draft
- **THEN** the system rejects the request and the draft is unchanged

#### Scenario: Abandoned draft never resumes
- **WHEN** the doctor opens the consultation page
- **THEN** no `ABANDONED` draft is restored, and abandoned visits do not appear in visit history

### Requirement: Abandoned draft retention
The system SHALL permanently delete `ABANDONED` drafts, including their child records, once they are older than the configured retention period (default 90 days), and SHALL NOT delete `ACTIVE` or `COMPLETED` drafts automatically.

#### Scenario: Purged after retention
- **WHEN** a draft was abandoned more than 90 days ago and the daily purge job runs
- **THEN** the draft and its child records are deleted

#### Scenario: Recent abandoned draft kept
- **WHEN** a draft was abandoned 10 days ago and the purge job runs
- **THEN** it is not deleted

#### Scenario: Active draft never purged
- **WHEN** an `ACTIVE` draft is older than the retention period
- **THEN** it is not deleted and the consultation remains resumable
