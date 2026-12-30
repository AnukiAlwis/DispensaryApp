## ADDED Requirements

### Requirement: Booking creates a linked visit and queue entry together
The system SHALL create the queue entry and the visit in one transaction when a patient is booked through `POST /visits`, and the visit SHALL store the id of its queue entry. If any part fails, nothing SHALL be saved.

#### Scenario: Successful booking
- **WHEN** a user with `VISIT_BOOK` books a patient with a doctor
- **THEN** a queue entry with status BOOKED and the next queue number for that doctor today is created
- **AND** an OPEN visit for the same patient and doctor is created, linked to that queue entry, with the doctor fee taken from the doctor's charge
- **AND** the response contains the visit id, the queue entry id and the queue number

#### Scenario: Failure saves nothing
- **WHEN** creating the visit fails after the queue entry was prepared
- **THEN** neither the queue entry nor the visit is saved
- **AND** the error is shown in the Add Visit dialog

### Requirement: Booking needs the VISIT_BOOK permission
The system SHALL require the `VISIT_BOOK` permission to book. `VISIT_BOOK` SHALL be seeded and granted to the ADMIN, DOCTOR, NURSE and RECEPTIONIST system roles on startup. The Add Visit button SHALL be shown only to users with `VISIT_BOOK`.

#### Scenario: Pharmacist cannot book
- **WHEN** a user without `VISIT_BOOK` calls `POST /visits`
- **THEN** the request is refused with 403
- **AND** the Add Visit button is not shown to that user

#### Scenario: Existing database gets the permission
- **WHEN** the backend starts on an existing database
- **THEN** the ADMIN, DOCTOR, NURSE and RECEPTIONIST system roles have `VISIT_BOOK`

### Requirement: Booking checks clinic and doctor
The system SHALL treat a patient or doctor from another clinic as not found, and SHALL refuse a doctor id whose user does not have the `DOCTOR` role.

#### Scenario: Patient from another clinic
- **WHEN** a booking names a patient id that belongs to another clinic
- **THEN** the request fails with not found and nothing is saved

#### Scenario: User is not a doctor
- **WHEN** a booking names a user without the `DOCTOR` role as the doctor
- **THEN** the request fails with "Not a doctor" and nothing is saved

### Requirement: One active booking per patient, doctor and day
The system SHALL refuse a booking when the patient already has a BOOKED, CHECKED_IN_WAITING or IN_PROGRESS queue entry with the same doctor today. A new booking SHALL be allowed once the earlier entry is SERVED, NO_SHOW or REMOVED. Booking SHALL always be for today.

#### Scenario: Duplicate active booking
- **WHEN** a patient already waiting for a doctor today is booked again with that doctor
- **THEN** the request fails with "Patient already in queue for this doctor today"

#### Scenario: Second visit after being served
- **WHEN** a patient who was served by a doctor today is booked again with the same doctor
- **THEN** the booking succeeds with a new queue number

### Requirement: Queue-only creation is blocked
The system SHALL refuse `POST /queue` with 410 Gone and the message "Use POST /visits", so a queue entry can never be created without a visit.

#### Scenario: Old endpoint called
- **WHEN** any client calls `POST /queue`
- **THEN** the response is 410 Gone with "Use POST /visits" and nothing is created
