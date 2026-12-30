## 1. Backend: draft entity and repository

- [x] 1.1 Create `VisitConsultation` entity (`visit_consultation`): id, tenant, one-to-one visit (unique), presentingComplaint, examinationFindings, workingDiagnosis, adviceToPatient (TEXT), doctorDiscountPct, pharmacyDiscountPct, `status` (`ACTIVE|COMPLETED|ABANDONED`), `abandonedAt`, `@Version` version, updatedAt, updatedBy
- [x] 1.2 Create `VisitConsultationRepository` with `findByTenantIdAndVisitId`
- [x] 1.3 Create `VisitConsultationDto` and `VisitConsultationUpdateDto` (all fields optional, plus `version`)

## 2. Backend: service and API

- [x] 2.1 Create `VisitConsultationService` (+ impl): `get` returns an empty draft if none exists; `update` applies only provided fields, validates visit is `OPEN`, checks version
- [x] 2.2 Add `VisitConsultationController`: `GET` and `PUT /visits/{visitId}/consultation`
- [x] 2.3 Map version mismatch to `409` in `GlobalExceptionHandler` and return the current draft
- [x] 2.4 Validate discount percentages are between 0 and 100
- [x] 2.5 Update visit completion to read the draft, write the summary `VisitNote`, apply discounts and close the visit
- [x] 2.6 Mark the draft `COMPLETED` on completion and `ABANDONED` (set `abandonedAt`) when the visit/queue entry is cancelled; reject `PUT` for non-`ACTIVE` drafts
- [x] 2.7 Add `app.consultation.abandoned-retention-days` (default 90) to `application.properties` and a daily `@Scheduled` purge of old `ABANDONED` drafts (enable scheduling if not already)
- [x] 2.8 Add service tests: partial update, stale version, closed visit, tenant isolation, abandon on cancel, purge keeps recent and active drafts

## 3. Frontend: service and autosave hook

- [x] 3.1 Add `consultationDraftService` (`get`, `save`) and `ConsultationDraft` types in `features/consults/types.ts`
- [x] 3.2 Add `useConsultationDraft(visitId)`: holds form state, tracks dirty fields, debounced (1.5 s) partial save, flush on tab change/`visibilitychange`/`pagehide`, retry with backoff, exposes `status`, `lastSavedAt`, `flush()`
- [x] 3.3 Handle `409`: reload latest draft and show a notice
- [x] 3.4 Add a `DraftStatusIndicator` component ("Draft saved hh:mm", "Saving…", "Not saved – retry")
- [x] 3.5 Add Save draft button wired to `flush()`

## 4. Frontend: session and resume

- [x] 4.1 Trim `consultationSlice` and `sessionStoragePersist` to identifiers only; remove `clinicalNotes` and discounts
- [x] 4.2 Rewrite resume in `ConsultsPage`: find `IN_PROGRESS` queue, load visit, draft, prescription items and bill from the backend; remove the 90-minute timeout
- [x] 4.3 Make `finalizeConsultation` flush the draft first and call completion without client-held notes
- [x] 4.4 Block Complete while saving or after a failed save

## 5. Verification

- [x] 5.1 Manual: type in a field, close the tab, reopen — values are restored (browser-verified, also with sessionStorage cleared)
- [x] 5.2 Manual: open the consultation in a second browser — saved data appears (browser-verified in an isolated second context)
- [x] 5.3 Manual: stop the backend during typing — indicator shows failure, text stays, retry works (browser-verified by simulating save failures; Complete stays disabled until the retry succeeds)
- [x] 5.4 Manual: cancel a queue entry that has a draft — it is not resumed and the row remains in the database as `ABANDONED` (verified via API: cancelling the visit marks the draft ABANDONED with data intact; queue entries cannot be cancelled once IN_PROGRESS, so visit cancel is the only path)
- [x] 5.5 Update `openspec/bugs.md` (notes saved to a different visit) once verified
- [ ] 5.6 Close the obsolete manual `sessionStorage` checks (14.x) in `consultation-session-persistence` and archive it
