## ADDED Requirements

### Requirement: Visit and queue responses carry the link
The visit response SHALL include `queueEntryId`, `queueNumber` and `queueStatus` (empty when unlinked). The queue response SHALL include `visitId` (empty when unlinked).

#### Scenario: Linked visit
- **WHEN** a linked visit is fetched
- **THEN** the response shows its queue entry id, queue number and queue status

### Requirement: View visits shows queue data for today's visits
Each card in Today's Visit on the View visits page SHALL show the visit status, the queue no and the queue status, with "-" when the visit is unlinked. The card SHALL decide "checked in" from the queue status, not the visit status.

#### Scenario: Booked visit
- **WHEN** a patient was booked today and not yet checked in
- **THEN** the card shows visit status OPEN, the queue no, queue status BOOKED, and offers check-in

#### Scenario: Old unlinked visit
- **WHEN** a visit has no queue entry
- **THEN** the card shows "-" for queue no and queue status

### Requirement: The bill dialog shows the bill's own visit
The bill dialog SHALL load the visit by the bill's visit id, not the patient's newest visit.

#### Scenario: Patient with two visits
- **WHEN** the bill of a patient's earlier visit is opened while the patient has a newer visit
- **THEN** the dialog shows the earlier visit's details

### Requirement: Dashboard "in consultation now" uses the link
The doctor dashboard SHALL mark an unfinished consultation as "in consultation now" only when that visit's own linked queue entry is IN_PROGRESS.

#### Scenario: Two visits on one day
- **WHEN** a patient has an unfinished consultation on one visit and another visit's queue entry is IN_PROGRESS
- **THEN** only the visit whose own queue entry is IN_PROGRESS is marked "in consultation now"
