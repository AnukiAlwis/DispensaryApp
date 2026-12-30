## Context

- `Patient` has id, tenant, first/last name, dob, gender, contact, address, createdAt/updatedAt, createdBy. Age is computed (`PatientAgeCalculator`). No allergies or summaries.
- Visits come from `visitService.getAllByPatientId`; each has `notes` (`VisitNote`) but no diagnosis/investigations/prescription detail in the response.
- Schema is managed by Hibernate `ddl-auto=update`.
- Existing permissions: `CONSULT_VIEW`, `CONSULT_EDIT`, `PATIENT_VIEW`, `PATIENT_EDIT`.

## Goals / Non-Goals

**Goals:**
- Allergies, social summary and history summary stored on the patient and shown in the consultation.
- "No known allergies" and "not yet asked" are distinguishable at a glance.
- Any doctor in the tenant can edit the History Summary, with a full, visible who/what/when history.
- Safe, partial saves that don't overwrite other patient fields.
- Visit history that shows enough clinical detail to inform the current visit.

**Non-Goals:**
- A structured allergy catalogue or drug-allergy interaction checks (free text list for now).
- Edit history for the Social Summary (it is an auto-saved scratch note; only its last-updated time is kept).
- Editing past visits.
- A UI for browsing the allergy audit log (it is recorded; the UI can follow).

## Decisions

**1. Store summaries on `Patient`.**
`allergyStatus` (enum `NOT_ASKED | NONE_KNOWN | HAS_ALLERGIES`, default `NOT_ASKED`), `allergies` (TEXT, one allergy per line), `socialSummary` (TEXT), `historySummary` (TEXT), `historySummaryVersion` (int, starts 0). They are patient-level, not visit-level, so they survive across visits. Alternative: a separate `patient_summary` table. Rejected: one row per patient and always read with the patient.

**2. Allergy status is an explicit three-state field.**
`NOT_ASKED` is the default for every existing and new patient, so nobody is ever silently shown as "no allergies". `HAS_ALLERGIES` requires at least one non-empty allergy line; for the other two states the list is cleared by the server. Display: `NOT_ASKED` → amber-outlined "Not yet asked" chip with a "Record" action; `NONE_KNOWN` → neutral-green "No known allergies" chip with a check icon; `HAS_ALLERGIES` → one warning badge per allergy. The doctor can change the status from the card (small popover with a radio group + list input) during the consultation, and staff can set it on the patient form. Alternative: infer "none" from an empty list. Rejected: that is exactly the ambiguity to remove.

**3. One audit table for deliberate edits: `patient_summary_edit`.**
Columns: id, tenant, patient, `field` (`HISTORY_SUMMARY | ALLERGIES`), `previousValue`, `newValue` (TEXT; for allergies the value is "status + list" serialised), `editedById`, `editedByName` (snapshot, so renames or deactivation don't rewrite history), `editedAt`. Rows are insert-only (no update/delete API). A row is written only when the value really changed. The first-ever save writes a row with an empty `previousValue`. Alternative: only store last editor/time on the patient. Rejected: the requirement is to see who did what over time.

**4. Dedicated partial endpoint `PATCH /patients/{id}/summaries`.**
Accepts any of `allergyStatus`+`allergies`, `socialSummary`, `historySummary` (with `historySummaryVersion`). Server writes an audit row for each of `historySummary` / allergy changes, increments `historySummaryVersion` when history changes, and returns the updated patient. This avoids sending the whole patient (and clobbering name/phone) from the consultation screen. Any doctor in the tenant (permission `CONSULT_EDIT` or `PATIENT_EDIT`) may call it.

**5. Concurrent History Summary edits use optimistic versioning.**
Because several doctors may edit the same history, the client sends the `historySummaryVersion` it loaded. A mismatch returns `409` with the current text, version, editor and time. The UI keeps the doctor's unsaved text in the textarea and shows a banner "Dr. X updated this at hh:mm" with *Show latest* (opens the latest text beside theirs) and *Overwrite* (re-sends with the new version). Nothing is lost silently, and the overwritten text remains in the edit log either way. Social Summary and allergies are last-write-wins (allergy changes are still logged).

**6. Edit history API and popup.**
`GET /patients/{id}/history-summary/edits?page=&size=` returns audit rows for `HISTORY_SUMMARY`, newest first (default size 20). The History Summary card header has an **Edit history** button with the edit count. It opens a dialog with a vertical timeline: avatar initials, editor name, date and time, a "+n / −m lines" change summary, and an expandable detail showing added lines (green) and removed lines (red) computed on the client from `previousValue` / `newValue` with a simple line diff. The first entry reads "Created". A "Load more" button pages older entries. Alternative: store the diff server-side. Rejected: storing full snapshots is simpler and lets the UI change how it renders differences.

**7. Social Summary autosaves; History Summary is explicit.**
Social Summary reuses the draft autosave pattern (debounced 1.5 s, "saved" status) and shows "Last updated by … · date" (from `updatedAt`/`updatedBy` on the patient). History Summary needs an explicit Save because it is a medically significant record that gets an audit entry per deliberate edit. Cancel discards the textarea.

**8. Visit history response carries clinical detail.**
Extend the visit list (or add `GET /patients/{id}/visit-history`) to return, per visit: doctor name, working diagnosis, investigations, prescription items (drug, dose, frequency, days) and notes, newest first. Includes visits by **all doctors in the tenant**. Only `CLOSED` visits with a `COMPLETED` draft (or legacy visits with no draft) are returned; `OPEN` and `CANCELLED` (abandoned) visits are excluded. `visitsCount` and `lastVisitAt` are derived server-side from the same set. Returns summaries for all visits and fetches nothing extra on expand, since the dataset per patient is small; add a page size (default 20) to bound it.

**9. Timeline UI.**
`VisitHistoryTimeline` renders a vertical line with dots; the latest visit is expanded on mount; each item is an accessible disclosure button.

## Risks / Trade-offs

- [Allergy data missing for existing patients] → every existing patient shows "Not yet asked" (amber), which prompts staff to record it; nobody is shown as allergy-free by default.
- [Concurrent History edits] → optimistic version check plus an immutable edit log.
- [Audit table growth] → rows are small and only written on real edits; paged API.
- [Larger visit-history payload] → page size cap and only summary fields.
- [Free-text allergies are not machine-checkable] → documented non-goal; structured allergies can follow.
- [Line diff on very large histories] → histories are short free text; diff runs only when an entry is expanded.

## Migration Plan

1. Add nullable columns and the `allergyStatus` column; existing rows read as `NOT_ASKED` (null is treated as `NOT_ASKED` in code, so no backfill is needed).
2. Hibernate creates `patient_summary_edit`.
3. Deploy API changes (additive; existing clients ignore new fields).
4. Deploy frontend.
5. Rollback: UI revert is safe; columns and the audit table remain unused.

## Open Questions

- None blocking. A future change can add a structured allergy list with drug interaction checks and a UI for the allergy audit log.
