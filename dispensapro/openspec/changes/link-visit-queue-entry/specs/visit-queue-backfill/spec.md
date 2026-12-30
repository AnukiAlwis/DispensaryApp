## ADDED Requirements

### Requirement: Startup links existing rows when the match is certain
On every startup the system SHALL link each unlinked visit to an unlinked queue entry with the same clinic, patient, doctor and day, only when there is exactly one such queue entry and that queue entry has exactly one such visit. Other rows SHALL stay unlinked. The step SHALL log how many rows were linked and skipped, and SHALL be safe to run again.

#### Scenario: One clear match
- **WHEN** an old visit has exactly one matching queue entry and that entry has no other matching visit
- **THEN** the visit is linked to that queue entry

#### Scenario: Unclear match
- **WHEN** an old visit has two matching queue entries on the same day
- **THEN** the visit stays unlinked and is counted as skipped

#### Scenario: Run twice
- **WHEN** the backend is restarted after a backfill
- **THEN** no new links are made and no existing link changes

### Requirement: Startup removes the old queue unique rule
On startup the system SHALL drop the unique constraint on queue entry patient + doctor + day + status if it still exists, so the same patient can have several served, no-show or removed entries with one doctor on one day.

#### Scenario: Patient served twice on one day
- **WHEN** a patient is served by a doctor, booked again with the same doctor the same day, and the second consultation is completed
- **THEN** the second completion succeeds without a database error
