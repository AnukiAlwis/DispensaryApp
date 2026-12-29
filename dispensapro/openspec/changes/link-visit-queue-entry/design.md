## Context

Today `CreateVisitForm` calls `POST /queue` and then `POST /visits`, one after the other, with no shared transaction and no stored link. Consultation start (`useConsultation.initiateConsultation`), resume (`ConsultsPage.resumeFromBackendQueue`) and the bill dialog (`BillingModal`) all take `visits[0]`, the patient's newest visit. Queue status changes (`QueueServiceImpl`) never touch the visit, and visit status changes (`VisitServiceImpl`, `VisitConsultationServiceImpl.complete`) never touch the queue, except through a client-side sequence of calls. The database is H2 with `ddl-auto=update` and no migration tool.

The decisions below were taken with the owner on 2026-12-29 (a quiz on affected places, then an architect review).

## Goals / Non-Goals

**Goals:**
- A stored, one-to-one link from each visit to its queue entry, created atomically.
- No screen guesses the visit any more.
- Visit and queue statuses can no longer disagree through a failed client call.
- Starting a consultation is one safe, repeatable backend call.

**Non-Goals:**
- Booking for a future date (appointments). Booking stays today-only.
- A UI for no-show / remove (they stay API-only, as today).
- A generic migration tool.

## Decisions

1. **The visit stores the queue entry (`Visit.queueEntry`, `@OneToOne`, nullable, unique column `queue_entry_id`).** Every visit created from now on has a queue entry, so the visit is the natural owner. Alternative: `QueueEntry.visitId`; rejected because the visit is what screens load, and the visit DTO needs the queue fields.

2. **New `VisitBookingService` owns booking.** Status sync sits where each status change happens (`QueueServiceImpl`, `VisitServiceImpl`, `VisitConsultationServiceImpl`) and uses repositories directly, so queue and visit services never call each other (no cycle). The duplicate check and queue-number logic move here from `QueueServiceImpl.createQueueEntry`; the visit setup moves from `VisitServiceImpl.createVisit`. `POST /visits` calls it; `POST /queue` returns 410. Alternative kept-in-both-endpoints was rejected by the owner to leave one booking path.

3. **New permission `VISIT_BOOK`.** Separates "can book" from "can run the queue" (`QUEUE_MANAGE`, which also allows start / serve / no-show) and "can change a visit" (`VISIT_EDIT`). Seeded with `grantToSystemRoles` so existing databases get it on restart. Alternative "need both VISIT_EDIT and QUEUE_MANAGE" was simpler but couples booking to queue control.

4. **Clinic and doctor checks in `book()`.** Patient and doctor from another clinic are answered as not found (project rule). The doctor must have a role named `DOCTOR`, the same test as `UserRequestDto.isDoctorChargeValid`.

5. **Start is one transaction (`PATCH /queue/{id}/start`).** Queue → IN_PROGRESS, then get-or-create prescription and bill for the linked visit, reusing the existing creation logic. If the entry is already IN_PROGRESS, return the existing ids. This fixes the retry that today always fails at the start step. The response adds `visitId`, `prescriptionId`, `billId` to the queue response.

6. **No fallback guess.** An unlinked queue entry gives "This queue entry has no visit". The backfill should leave very few such rows, and only on the day of deployment.

7. **Status sync lives in the backend.**
   - NO_SHOW / REMOVED → linked OPEN visit CANCELLED + `VisitConsultationService.markAbandoned`.
   - `complete` → linked IN_PROGRESS queue SERVED (`servedAt`), same transaction; the frontend serve step is removed; `serve` on SERVED returns quietly.
   - Visit CANCELLED → linked BOOKED / CHECKED_IN_WAITING queue REMOVED; refused if IN_PROGRESS.

8. **Drop the queue unique rule.** `(patient_id, doctor_id, queue_date, status)` makes a second SERVED row for the same patient, doctor and day fail, which would now fail `complete`. Remove it from the entity and drop it at startup by looking up its generated name in `INFORMATION_SCHEMA` (`ddl-auto=update` never drops constraints). The code check for one active entry stays.

9. **Backfill at startup, strict** (`config/VisitQueueBackfill`, its own `CommandLineRunner`, separate from `DataInitializer`). Link only one-to-one matches on clinic, patient, doctor and day. Idempotent; logs counts. Same step drops the unique rule.

## Risks / Trade-offs

- [Custom roles lose Add Visit until granted `VISIT_BOOK`] → note in release notes; system roles are granted automatically.
- [A custom doctor role not named `DOCTOR` cannot be booked] → acceptable now; revisit if clinics create such roles.
- [Unlinked IN_PROGRESS entries on deployment day cannot be started or resumed] → deploy outside clinic hours; backfill first.
- [Old browser tabs still call serve after complete] → `serve` is idempotent.
- [Old clients call `POST /queue`] → 410 with a clear message.
- [No-shows now cancel visits, changing dashboard counts] → check the doctor "unfinished" list and owner figures.
- [Overlap with `consultation-workspace-layout`, `consultation-clinical-tabs`, `patient-context-panel`, which touch `useConsultation.ts` / `ConsultsPage.tsx`] → implement this change first.

## Migration Plan

1. Deploy backend: Hibernate adds `visit.queue_entry_id`; startup drops the queue unique rule, backfills links and grants `VISIT_BOOK`.
2. Deploy frontend at the same time (it depends on the new responses).
3. Rollback: the new column is nullable and ignored by old code; old code still works except `POST /queue` (restore the endpoint) and the dropped unique rule (harmless to leave dropped).

## Open Questions

None.
