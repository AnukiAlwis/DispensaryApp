## Why

During a consultation the doctor needs the patient's context at a glance: who they are, allergies, long-term history, social background and past visits. Today the header shows only name, age, gender and booking time, and past visits show notes only. Allergies, social and long-term history have nowhere to be recorded, which is a patient-safety gap (allergies in particular, where "none" and "not yet asked" must never look the same).

## What Changes

- **Patient information card**: blue header (avatar initials, "CURRENTLY CONSULTING" with a live dot, name, Queue pill) and a 4-column facts grid: Patient ID, Age, Gender, Phone, Booking, Visits (count), Last visit, Allergies.
- **Allergy status**: allergies have three explicit states: *Not yet asked* (default), *No known allergies* and *Has allergies* (with a list). Each renders differently so "none" can never be confused with "not asked". Allergies can be recorded or changed from the card during the consultation and from the patient form.
- **Social Summary** (right column): multi-line box for occupation, living situation and habits; auto-saves.
- **History Summary** (right column): long-term medical history shown as a list; Edit switches to a textarea, Save returns to view. **Any doctor in the same tenant can edit it.** Every save is recorded in an immutable **edit history** (who, when, what changed) that opens in a popup timeline from an "Edit history" button.
- **Visit History** (right column): vertical timeline, newest first. Each visit shows date, doctor and diagnosis, and expands to Preliminary Diagnosis, Investigations, Prescription and Notes. The latest visit opens by default. Includes visits by all doctors in the tenant.
- **Backend/DB**: add patient fields (`allergyStatus`, `allergies`, `socialSummary`, `historySummary`, `historySummaryVersion`), a new `patient_summary_edit` log table, and expose them on the patient API; extend the visit-history response with diagnosis, investigations, prescription items and notes.

## Capabilities

### New Capabilities
- `patient-info-card`: Facts grid and the three-state allergy display for the patient being consulted.
- `patient-summaries`: Social Summary (auto-save), History Summary (edit/save) and the History Summary edit-history timeline, stored on the patient.
- `visit-history-timeline`: Expandable, newest-first timeline of previous visits with clinical detail.

### Modified Capabilities
<!-- openspec/specs/ has no spec files yet. -->

## Impact

- **Backend**: `Patient` entity gets new columns (Hibernate `ddl-auto=update` adds them as nullable/defaulted); new `PatientSummaryEdit` entity and repository; `PatientRequestDto`/`PatientResponseDto` extended; new `PATCH /patients/{id}/summaries` for partial updates; new `GET /patients/{id}/history-summary/edits`; visit list endpoint returns clinical detail per visit; `visitsCount` and `lastVisitAt` computed.
- **Frontend**: `ActivePatientHeader` replaced by `PatientInfoCard`; new `SocialSummaryCard`, `HistorySummaryCard`, `HistoryEditsDialog`, `VisitHistoryTimeline` (replaces `PastVisitsAccordion`); `Patient` type extended; patient form gets the allergy status and list.
- **Permissions**: editing allergies, History Summary and Social Summary requires `CONSULT_EDIT` or `PATIENT_EDIT`; viewing the edit history requires `CONSULT_VIEW` or `PATIENT_VIEW`.
- **Depends on**: `consultation-workspace-layout` (right column slot); visit clinical detail comes from `consultation-draft-persistence` and `consultation-clinical-tabs`.
