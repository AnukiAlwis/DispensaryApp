## 1. Data model and permission

- [x] 1.1 Add `Visit.queueEntry` (`@OneToOne`, LAZY, nullable, unique `queue_entry_id`) and `VisitRepository.findByQueueEntryId`
- [x] 1.2 Remove `uniqueConstraints` from `QueueEntry`
- [x] 1.3 Add `VISIT_BOOK` to `Permissions.java`, seed it in `DataInitializer.seedPermissions`, grant to ADMIN, DOCTOR, NURSE, RECEPTIONIST via `grantToSystemRoles`
- [x] 1.4 Add `queueEntryId`, `queueNumber`, `queueStatus` to `VisitResponseDto`; `visitId`, `prescriptionId`, `billId` to `QueueResponseDto`; fill them in the mappers

## 2. Booking

- [x] 2.1 Create `VisitBookingService` + impl with `book(tenantId, userId, patientId, doctorId)`: clinic checks (not found), `DOCTOR` role check, duplicate active-entry check, queue number, linked visit with doctor fee, one transaction
- [x] 2.2 `POST /visits` calls `book`, requires `VISIT_BOOK`, returns visit id, queue id, queue number
- [x] 2.3 `POST /queue` returns 410 Gone "Use POST /visits"; remove the old create logic from `QueueServiceImpl`

## 3. Consultation start and status sync

- [x] 3.1 `PATCH /queue/{id}/start`: one transaction, IN_PROGRESS + get-or-create prescription and bill for the linked visit; repeat on IN_PROGRESS returns the same ids; unlinked entry fails with "This queue entry has no visit"
- [x] 3.2 `complete` serves the linked IN_PROGRESS queue entry in the same transaction; `serve` on SERVED returns quietly
- [x] 3.3 NO_SHOW / REMOVED cancel the linked OPEN visit and abandon its draft
- [x] 3.4 Visit CANCELLED removes a BOOKED / CHECKED_IN_WAITING queue entry; refused while IN_PROGRESS
- [x] 3.5 Dashboard `doctorUnfinished`: "in consultation now" from the visit's own linked queue entry

## 4. Startup backfill

- [x] 4.1 Startup step (`config/VisitQueueBackfill`, its own startup runner) drops the old queue unique constraint if present (name from `INFORMATION_SCHEMA`)
- [x] 4.2 Same step links unlinked visits to queue entries on one-to-one matches only (clinic, patient, doctor, day); logs linked and skipped counts; idempotent

## 5. Frontend

- [x] 5.1 Add `VISIT_BOOK` to `types/enums.tsx`; add new fields to `features/visits/types.ts` and `features/Queues/types.ts`
- [x] 5.2 `CreateVisitForm` + `useVisit`: one `visitService.create` call; re-throw errors; button gated on `VISIT_BOOK`; remove `addQueue` / `queueService.create`
- [x] 5.3 `useConsultation.initiateConsultation`: one start call, use returned ids; retry calls start again; remove the serve step from finalize
- [x] 5.4 `ConsultsPage` resume: use `inProgressQueue.visitId` (no `visits[0]`); error when missing
- [x] 5.5 `BillingModal`: load the visit by `bill.visitId`
- [x] 5.6 `VisitSummaryCard` + `VisitsPage`: show visit status, queue no, queue status ("-" if unlinked); checked-in from `queueStatus`

## 6. Tests

- [x] 6.1 Backend: booking links both (rollback relies on the service transaction; not tested separately); clinic and doctor checks; duplicate rule; `POST /queue` 410
- [x] 6.2 Backend: start twice returns same ids; complete serves queue; serve twice harmless; no-show cancels visit; cancel refused while in progress; same-day second serve succeeds
- [x] 6.3 Backend: backfill links one-to-one only and is idempotent
- [x] 6.4 Frontend: `VisitSummaryCard` shows queue fields and "-" when unlinked

## 7. Docs

- [x] 7.1 Update `doc/API-Documentation.md` (the Postman collections have no queue or visit requests, nothing to change there) (POST /visits, POST /queue blocked, start response, new fields, `VISIT_BOOK`)
- [x] 7.2 Update bug 1 and bug 6 in `doc/Bugs-2026-12-28.md` with the chosen fix
