## Why

Today the consultation workspace keeps clinical notes and discounts only in browser `sessionStorage`; they reach the database only when the doctor clicks Complete. Closing the tab, clearing site data or switching device loses the doctor's work. The redesigned workspace adds many more fields (diagnosis, investigations, treatments, outside prescription, social summary), so the risk of data loss grows. A consultation must never lose data, and an interrupted consultation must be resumable from the server.

## What Changes

- Add a server-side **consultation record** (one per visit) that stores the in-progress consultation: presenting complaint, examination findings, working diagnosis, advice to patient, and the doctor/pharmacy discount percentages.
- Add `GET /visits/{visitId}/consultation` and `PUT /visits/{visitId}/consultation` to read and save the draft (partial updates, optimistic `version` check).
- Add a frontend **autosave** hook: changes are saved a short time after the doctor stops typing, on tab switch, and on page hide. A "Draft saved hh:mm" indicator shows status, with an error/retry state when a save fails.
- Add a **Save draft** button that flushes any pending changes immediately.
- Change **resume**: on opening Consults, an `IN_PROGRESS` queue entry is restored entirely from the database (draft, prescription, bill, discounts), not from `sessionStorage`.
- **BREAKING (internal)**: clinical notes and discounts are no longer sourced from the Redux/sessionStorage session; Redux keeps only identifiers (queue, patient, visit, prescription, bill).
- Completing the consultation reads the saved draft rather than local state.
- Add a **draft lifecycle**: `ACTIVE` while the visit is open, `COMPLETED` when the consultation is completed, `ABANDONED` when the queue entry or visit is cancelled. Abandoned drafts are kept read-only for audit, are never offered for resume, and are purged after a retention period (default 90 days).
- This change **supersedes** the clinical-content part of `consultation-session-persistence` (notes and discounts in `sessionStorage`). Identifier-only session state stays.

## Capabilities

### New Capabilities
- `consultation-draft`: Server-side storage, API, autosave and resume of the in-progress consultation record.

### Modified Capabilities
<!-- openspec/specs/ has no spec files yet; nothing to modify at requirement level. -->

## Impact

- **Backend (`dispensary`)**: new `VisitConsultation` entity, repository, DTOs, service and controller; `VisitService` completion logic reads the record. Schema is created by Hibernate (`ddl-auto=update`), so no migration scripts.
- **Frontend (`dispensapro`)**: `consultationSlice` / `sessionStoragePersist` trimmed to identifiers; new `useConsultationDraft` hook and `consultationDraftService`; `ConsultsPage` resume logic rewritten; `ClinicalNotesSection` replaced by the diagnosis tab (see `consultation-clinical-tabs`).
- **Fixes**: removes the "clinical notes saving to a different visit" risk listed in `openspec/bugs.md` by always addressing the draft by `visitId`.
- **Cancel flow**: cancelling a queue entry / visit marks its draft `ABANDONED` (no data is deleted at that moment).
- **Housekeeping**: a daily scheduled job purges `ABANDONED` drafts older than the retention period (`app.consultation.abandoned-retention-days`, default 90).
- **Dependencies**: the other three changes (`consultation-workspace-layout`, `patient-context-panel`, `consultation-clinical-tabs`) build on this one.
