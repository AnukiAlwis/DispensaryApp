## Context

- Backend: Spring Boot + JPA, H2 file DB, `spring.jpa.hibernate.ddl-auto=update` (no migration tool). Multi-tenant via `TenantContext`.
- Visit statuses are `OPEN`, `CLOSED`, `CANCELLED`. A queue entry goes `IN_PROGRESS` when a consultation starts; initiation creates a visit, prescription and bill.
- Prescription items are already saved to the backend immediately when added. Clinical notes (a `VisitNote`) and discounts are written only in the finalize cascade (`useConsultation.finalizeConsultation`). Until then they exist only in Redux, mirrored to `sessionStorage`.
- `resumeFromSession` / `resumeFromBackendQueue` in `ConsultsPage` rebuild the page, but cannot restore notes or discounts from the server.

## Goals / Non-Goals

**Goals:**
- No consultation data is lost if the tab closes, the browser crashes or the doctor changes device.
- Autosave with visible status, plus an explicit Save draft.
- Resume restores every field from the database.
- A single, extensible draft record the later changes can add sections to.

**Non-Goals:**
- Real-time multi-user editing or merge of concurrent edits (one doctor per visit; a version check only detects conflicts).
- Offline queueing beyond a short in-memory retry.
- Redesigning the finalize cascade steps beyond reading from the draft.

## Decisions

**1. One `visit_consultation` row per visit, partial-update PUT.**
Scalar fields live on one entity (`visitId` unique, `tenantId`, text fields, discount percentages, `version`, `updatedAt`, `updatedBy`). `PUT` accepts any subset of fields and only updates those provided. Alternative: store a JSON blob per visit. Rejected: harder to query, validate and print, and the later changes need relational rows for investigations, treatments and outside prescription.

**2. Optimistic concurrency with `version`.**
`PUT` carries the client's last known `version`; a mismatch returns `409`. The client reloads and shows a notice. This protects against the same visit open in two tabs overwriting each other. Alternative: last-write-wins. Rejected because losing data is the main thing we are avoiding.

**3. Autosave policy (client).**
Debounce 1.5 s after the last edit, flush on tab change, `visibilitychange`/`pagehide` and on Save draft. Only changed fields are sent. Failed saves retry with backoff (up to 3 times) and the indicator shows "Not saved – retry". Complete is blocked while a save is pending or failed. Alternative: save on blur only. Rejected: too easy to lose text typed in a focused box.

**4. Keep Save draft.**
The current system has no autosave, so we add it, and keep the button as a manual "save now" that also reassures the doctor. It calls the same flush function.

**5. Server is the source of truth for resume.**
Redux stores only IDs. On load, if an `IN_PROGRESS` queue entry exists for the doctor, fetch visit, draft, prescription items and bill and hydrate the UI. `sessionStorage` is no longer read for clinical content. The 90-minute client timeout is removed: an in-progress visit stays resumable until completed or cancelled.

**6. Completion reads the draft.**
Finalize no longer sends notes from the client. The backend takes the saved draft, writes the visit summary note (so existing "Past visits" keeps working), applies discounts and closes the visit. Completion first flushes any pending autosave.

## Risks / Trade-offs

- [Chatty saves] → debounce + partial payloads; one small row per visit.
- [Draft and visit note duplication] → the draft is the working copy; the `VisitNote` is written once at completion.
- [Stale draft after a failed save] → retry and blocking Complete while unsaved.
- [Two tabs on one visit] → version check returns 409, UI reloads latest.
- [Schema drift with `ddl-auto=update`] → new table only; no destructive changes.

## Migration Plan

1. Deploy backend with the new table and endpoints (additive).
2. Deploy frontend that uses them.
3. Visits already `IN_PROGRESS` at deploy time have no draft row; `GET` returns an empty draft, so they open normally.
4. Rollback: frontend can revert independently; the extra table is harmless.
## Decisions on previously open questions

**7. Draft lifecycle and abandoned drafts.**
`visit_consultation.status` is `ACTIVE | COMPLETED | ABANDONED` (default `ACTIVE`). Completing the visit sets `COMPLETED`. Cancelling the visit (or its queue entry) sets `ABANDONED`. An abandoned draft keeps all its data (including child rows added by later changes) but: `PUT` is rejected, it is never used to resume, and it is excluded from visit history. This protects against accidental data loss (a mistaken cancel can be investigated) without cluttering the doctor's view. Alternative: delete on cancel. Rejected: irreversible, and clinical text may matter for audit.

**8. Retention of abandoned drafts.**
A `@Scheduled` daily job hard-deletes `ABANDONED` drafts (and their child rows) older than `app.consultation.abandoned-retention-days` (default 90) based on `abandonedAt`. `ACTIVE` drafts are never auto-deleted: an `IN_PROGRESS` consultation stays resumable until completed or cancelled (consistent with removing the 90-minute limit). `COMPLETED` drafts are kept permanently because they feed visit history.

**9. Relationship to `consultation-session-persistence`.**
That change (42 of 49 tasks done; the remaining 7 are manual `sessionStorage` checks) stored notes and discounts client-side. This change replaces that storage. Its remaining manual checks are obsolete and should be closed when this change lands; the identifier-only persistence it introduced is kept.

## Open Questions

- None blocking. Retention days can be tuned via configuration.
