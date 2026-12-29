## Why

A visit and its queue entry are created by two separate calls from the screen, and nothing stores that they belong together. Every screen that needs "the visit for this queue entry" guesses by taking the patient's newest visit. That guess has already caused two bugs (prescription unique-index error, clinical notes saved to a different visit). It also leaves half-created data and statuses that disagree, and it stops screens from showing the queue no and queue status for a visit. The original story (`doc/stories/MainStory.md`, stories 3 and 6) said both should be created together and move together; nothing records a reason for splitting them. Tracked as bug 1 (and bug 6) in `doc/Bugs-2026-12-28.md`.

## What Changes

- Each visit stores the id of its queue entry (new nullable `queue_entry_id` on `visit`, unique).
- One backend call, `POST /visits`, creates the queue entry and the visit together in one transaction.
- **BREAKING**: `POST /queue` is blocked and returns 410 Gone ("Use POST /visits").
- **BREAKING**: `POST /visits` requires a new permission `VISIT_BOOK` instead of `VISIT_EDIT`. It is seeded for ADMIN, DOCTOR, NURSE and RECEPTIONIST. Custom roles must be granted it by an admin.
- Booking checks that the patient and doctor belong to the current clinic (otherwise not found) and that the chosen user has the `DOCTOR` role.
- Booking stays today-only.
- `PATCH /queue/{id}/start` starts the queue entry and gets-or-creates the prescription and bill for the linked visit in one transaction, and returns their ids. Calling it again returns the same ids.
- The backend keeps statuses in step: no-show or remove cancels the visit; completing the consultation also serves the queue entry; cancelling a visit removes its waiting queue entry and is refused while the consultation is in progress; serving an already served entry is harmless.
- The queue's unique rule on patient + doctor + day + status is removed, so a patient can be served twice by the same doctor on one day.
- A startup step links existing visits and queue entries when there is exactly one match on both sides, and drops the old unique rule.
- Screens stop guessing: consultation start/resume, the bill dialog and the doctor dashboard use the link. View visits shows visit status, queue no and queue status.

## Capabilities

### New Capabilities
- `visit-booking`: creating a visit and its queue entry together, the link between them, who may book, duplicate and clinic checks.
- `visit-queue-lifecycle`: starting and finishing a consultation through the link, and keeping visit and queue statuses in step.
- `visit-queue-backfill`: linking existing rows and removing the old queue unique rule at startup.
- `visit-queue-display`: showing the linked queue data on View visits, the bill dialog and the doctor dashboard.

### Modified Capabilities
(none; there are no main specs yet)

## Impact

- Backend: `Visit`, `QueueEntry`, `VisitServiceImpl`, `QueueServiceImpl`, `VisitConsultationServiceImpl`, `PrescriptionServiceImpl`, `BillServiceImpl`, `DashboardServiceImpl`, `VisitController`, `QueueController`, DTOs, `Permissions`, `DataInitializer`; new `VisitBookingService` and startup backfill.
- Frontend: `CreateVisitForm`, `useVisit`, `useQueue`/`QueueService`, `useConsultation`, `ConsultsPage`, `BillingModal`, `VisitsPage`, `VisitSummaryCard`, visit and queue types, permission enum.
- API: `POST /visits` response and permission, `POST /queue` removed, `PATCH /queue/{id}/start` response, new fields on visit and queue responses.
- Docs: `doc/API-Documentation.md`, Postman collection, `doc/Bugs-2026-12-28.md`.
- Database: new column `visit.queue_entry_id`; queue unique constraint dropped. No migration tool: changes happen at startup.
