## ADDED Requirements

### Requirement: Visit history timeline
The workspace SHALL show the patient's previous visits as a vertical timeline, newest first, with the visit count in the header.

#### Scenario: Ordered newest first
- **WHEN** the patient has visits on 12 Aug 2026, 3 Mar 2026 and 18 Nov 2025
- **THEN** they are listed in that order and the header shows "3 visits"

#### Scenario: Current visit excluded
- **WHEN** a consultation is in progress
- **THEN** the in-progress visit is not listed as a previous visit

#### Scenario: Abandoned visits excluded
- **WHEN** a previous visit was cancelled and its draft abandoned
- **THEN** it is not listed and not counted

#### Scenario: All doctors included
- **WHEN** the patient was seen by different doctors in the same tenant
- **THEN** all their completed visits are listed, each with its own doctor name

#### Scenario: No previous visits
- **WHEN** the patient has no previous visits
- **THEN** an empty state "No previous visits" is shown

### Requirement: Visit summary line
Each timeline item SHALL show the visit date, the doctor's name and the working diagnosis.

#### Scenario: Collapsed item
- **WHEN** a visit item is collapsed
- **THEN** it shows "12 Aug 2026" and "Dr. John Doe · Acute gastritis"

#### Scenario: Missing diagnosis
- **WHEN** a visit has no recorded diagnosis
- **THEN** the summary shows the doctor name only

### Requirement: Expandable visit detail
Expanding a visit SHALL show its Preliminary Diagnosis, Investigations, Prescription and Notes, omitting sections with no data.

#### Scenario: Expand
- **WHEN** the doctor expands a visit
- **THEN** its preliminary diagnosis, investigations, prescription items (drug, dose, frequency, days) and notes are shown

#### Scenario: Empty section omitted
- **WHEN** a visit has no investigations
- **THEN** the Investigations section is not shown for that visit

### Requirement: Latest visit opens by default
The most recent previous visit SHALL be expanded when the timeline first loads.

#### Scenario: Default expansion
- **WHEN** the timeline loads
- **THEN** only the latest visit is expanded and the others are collapsed

#### Scenario: Independent toggling
- **WHEN** the doctor expands another visit
- **THEN** it opens without collapsing the latest visit

### Requirement: Accessible disclosure
Each visit header SHALL be a button exposing its expanded state to assistive technology.

#### Scenario: ARIA state
- **WHEN** a visit is expanded or collapsed
- **THEN** its header reflects `aria-expanded` accordingly
