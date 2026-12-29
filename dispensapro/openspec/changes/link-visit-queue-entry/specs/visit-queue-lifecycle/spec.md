## ADDED Requirements

### Requirement: One call starts a consultation
`PATCH /queue/{id}/start` SHALL, in one transaction, move the queue entry to IN_PROGRESS and get or create the prescription and the bill for its linked visit, and SHALL return the visit id, prescription id and bill id. The screen SHALL use these ids and SHALL NOT guess the visit.

#### Scenario: Start
- **WHEN** a doctor starts a checked-in patient
- **THEN** the queue entry is IN_PROGRESS
- **AND** the response contains the linked visit id and the prescription and bill ids for that visit

#### Scenario: Retry after a failure
- **WHEN** start is called again on an IN_PROGRESS entry
- **THEN** it returns the same visit, prescription and bill ids without an error and creates nothing new

#### Scenario: Two open visits for one patient
- **WHEN** a patient booked with doctor A and doctor B is started by doctor A
- **THEN** the prescription and bill belong to doctor A's visit

#### Scenario: Unlinked queue entry
- **WHEN** start or resume is attempted on a queue entry that has no linked visit
- **THEN** it fails with "This queue entry has no visit" and nothing is changed

### Requirement: Completing a consultation serves the queue entry
Completing the consultation SHALL close the visit and move its linked IN_PROGRESS queue entry to SERVED with the served time, in the same transaction. The screen SHALL NOT make a separate serve call. Serving an entry that is already SERVED SHALL return it without an error.

#### Scenario: Complete
- **WHEN** the doctor completes the consultation
- **THEN** the visit is CLOSED and its queue entry is SERVED

#### Scenario: Serve called twice
- **WHEN** serve is called on an entry that is already SERVED
- **THEN** the entry is returned unchanged with no error

### Requirement: No-show and remove cancel the visit
Marking a queue entry NO_SHOW or REMOVED SHALL cancel its linked visit if the visit is OPEN, and SHALL abandon its consultation draft.

#### Scenario: No-show
- **WHEN** a booked queue entry is marked no-show
- **THEN** its visit becomes CANCELLED and its consultation draft is abandoned

### Requirement: Cancelling a visit removes its waiting queue entry
Cancelling a visit SHALL move its linked BOOKED or CHECKED_IN_WAITING queue entry to REMOVED. Cancelling SHALL be refused while the linked queue entry is IN_PROGRESS.

#### Scenario: Cancel a waiting visit
- **WHEN** a visit whose queue entry is CHECKED_IN_WAITING is cancelled
- **THEN** the visit is CANCELLED and the queue entry is REMOVED

#### Scenario: Cancel during consultation
- **WHEN** a visit whose queue entry is IN_PROGRESS is cancelled
- **THEN** the request fails with "Consultation in progress; finish or abandon it first" and nothing changes
