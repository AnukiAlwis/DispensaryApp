## 1. Backend: patient fields, audit log and API

- [ ] 1.1 Add to `Patient`: `allergyStatus` (enum `NOT_ASKED|NONE_KNOWN|HAS_ALLERGIES`, treat null as `NOT_ASKED`), `allergies`, `socialSummary`, `historySummary` (TEXT), `historySummaryVersion` (int, default 0), `summariesUpdatedAt/By` for the Social Summary footer
- [ ] 1.2 Add `PatientSummaryEdit` entity (`patient_summary_edit`: tenant, patient, `field` enum `HISTORY_SUMMARY|ALLERGIES`, previousValue, newValue, editedById, editedByName snapshot, editedAt) and repository; no update/delete methods exposed
- [ ] 1.3 Extend `PatientRequestDto` (allergyStatus, allergies) and `PatientResponseDto` (all new fields, last history editor name/time, `historySummaryVersion`, `historyEditCount`, `visitsCount`, `lastVisitAt`)
- [ ] 1.4 Add `PATCH /patients/{id}/summaries` with a partial DTO; validate `HAS_ALLERGIES` needs at least one allergy, clear the list for the other states; write an audit row only when a value really changes; check `historySummaryVersion` and return `409` with the current values on mismatch
- [ ] 1.5 Add `GET /patients/{id}/history-summary/edits?page=&size=` (newest first, default 20)
- [ ] 1.6 Authorise with `CONSULT_EDIT` or `PATIENT_EDIT` (PATCH) and `CONSULT_VIEW` or `PATIENT_VIEW` (edits list); enforce tenant isolation so any doctor in the tenant can edit
- [ ] 1.7 Service tests: partial update, allergy status rules, audit row only on real change, version conflict, different doctor edits, unchanged history, tenant isolation, renamed editor keeps old name

## 2. Backend: visit history detail

- [ ] 2.1 Add `GET /patients/{id}/visit-history` (paged, newest first) returning doctor name, working diagnosis, investigations, prescription items and notes for all doctors in the tenant; exclude `OPEN` visits and `CANCELLED`/abandoned ones
- [ ] 2.2 Compute `visitsCount` and `lastVisitAt` from the same set of completed visits
- [ ] 2.3 Add tests for ordering, exclusion of the open and cancelled visits, multiple doctors and empty results

## 3. Frontend: types and services

- [ ] 3.1 Extend the `Patient` type and `patientService` (`updateSummaries`, `getHistoryEdits`, `getVisitHistory`)
- [ ] 3.2 Add the allergy status (radio) and allergy list to the patient create/edit form, with validation for `HAS_ALLERGIES`

## 4. Frontend: patient info card

- [ ] 4.1 Create `PatientInfoCard` replacing `ActivePatientHeader` (header with live dot and Queue pill, 4-column facts grid)
- [ ] 4.2 Build `AllergyCell`: warning badges for `HAS_ALLERGIES`, green "No known allergies" chip for `NONE_KNOWN`, amber "Not yet asked" chip with Record action for `NOT_ASKED`; show "—" for other missing values
- [ ] 4.3 Add the allergy popover (status radio + list input) that saves via `PATCH /summaries`
- [ ] 4.4 Make the grid responsive (2 columns on narrow widths)

## 5. Frontend: right-column cards

- [ ] 5.1 Create `SocialSummaryCard` using the debounced autosave pattern with status, retry and "Last updated by … · date"
- [ ] 5.2 Create `HistorySummaryCard` with view list, Edit/Save/Cancel, empty state, "Last edited by … · date" footer, version handling and the 409 conflict banner (Show latest / Overwrite)
- [ ] 5.3 Create `HistoryEditsDialog` opened by an "Edit history (n)" button: vertical timeline, editor name, date/time, "+n / −m lines" chips, expandable green/red line diff, "Created" label for the first entry, "Load more" paging
- [ ] 5.4 Add a small pure line-diff utility with unit tests
- [ ] 5.5 Create `VisitHistoryTimeline` (vertical line, dots, accessible disclosure buttons, latest expanded by default, empty state) and remove `PastVisitsAccordion`
- [ ] 5.6 Mount the three cards in the workspace right column

## 6. Verification

- [ ] 6.1 Manual: an existing patient shows amber "Not yet asked"; record an allergy from the card — the badge appears and survives reload
- [ ] 6.2 Manual: choose "No known allergies" — green chip appears, list is cleared
- [ ] 6.3 Manual: edit History Summary as two different doctors — footer and Edit history timeline show both, with correct added/removed lines
- [ ] 6.4 Manual: with the same patient open in two browsers, save from both — the second sees the conflict banner and no text is lost
- [ ] 6.5 Manual: save History Summary without changes — no new entry appears
- [ ] 6.6 Manual: reload during a consultation — Social Summary text is still there
- [ ] 6.7 Manual: confirm the latest visit is expanded, and the in-progress and cancelled visits are not listed
