## Context

- The data needed for the first release already exists: `Bill` (doctor fee, medicine and treatment totals before and after discount, grand total, status DUE/PAID/VOID, `createdAt`, `calculatedAt`), `QueueEntry` (doctor, status, `checkedInAt`, `inProgressAt`, `servedAt`, `queueDate`), `Visit`, `VisitConsultation` (status ACTIVE/COMPLETED/ABANDONED, `workingDiagnosis`) and `Patient`.
- The top summary bar (`GET /summary/today`, `SummaryServiceImpl`) already computes per-doctor "income" (sum of `grandTotal` of PAID bills by `CAST(createdAt AS date)`) and "charity" (doctor and pharmacy discounts, not treatment). The dashboard reuses the PAID-only rule so the numbers agree.
- Doctor attribution for bills is `bill.prescription.doctor`, as in the summary queries.
- Users hold a `Set<Role>`; permissions reach the UI through the login response and `useHasPermission` / `<Can>`.
- There is no chart library in `dispensapro`; `@tanstack/react-query` and `dayjs` are present.
- Data volumes are one clinic's: hundreds to low thousands of visits per month.

## Goals / Non-Goals

**Goals:**
- Two tabs (My day, Clinic) driven by two permissions, with a doctor-owner seeing both.
- Correct, explainable figures with fair previous-period comparison.
- Each card loads and fails on its own; the page works on a phone.

**Non-Goals:**
- Stock, suppliers, top medicines, custom ranges, profit, follow-ups, targets (later phases).
- Pre-aggregated reporting tables or background jobs.

## Decisions

### Periods are resolved on the server
`period` is one of `TODAY`, `THIS_WEEK`, `THIS_MONTH`, `LAST_MONTH`. A `DashboardPeriod` helper turns it into `[from, to)` for the current period and the matching previous range, using the zone that writes the `LocalDateTime` columns. Today that is the JVM default zone (there is no time zone setting yet); a new optional `app.timezone` property overrides it, and when unset the JVM default is used. Weeks start on Monday. Periods ending "now" compare with the same elapsed span of the previous period (This month on the 15th at 11:00 → 1st 00:00 to 15th 11:00 of the month before; for a shorter previous month, clamp to its last day). Every response echoes both ranges so the UI can label them: the selected dates next to the period selector, and the compared dates on every comparison chip ("vs 1–15 Feb", "vs yesterday by 11:00", "vs all of January"). Labels are built from these ranges, never hard-coded, so what is shown always matches what was calculated.
*Alternative*: compute ranges in the browser and send dates. Rejected: two clocks and time zones disagreeing is the classic source of wrong dashboards; the server owns the data's zone.

### One endpoint per card, not one per page
`/dashboard/doctor/{queue,activity,money,unfinished,clinical}` and `/dashboard/owner/{money,revenue-series,flow,doctors}`, each `GET ?period=`, plus drill-down list endpoints (`/dashboard/owner/bills`, `/dashboard/owner/visits?doctorId=`, `/dashboard/doctor/visits`, …). Each returns `{ current, previous, range, previousRange }` or a list.
*Why*: cards load, refresh and fail independently (spec), queries stay small, and the doctor endpoints never take a doctor id: they use `TenantContext`'s current user, which enforces "own figures only" by construction.
*Alternative*: one big `/dashboard/owner` payload. Simpler to call, but one slow or failing query blanks the whole page.

### Aggregate in Java over narrow projections
Each card runs one or two JPQL queries returning small projections for the period (for example bill id, doctor id, fee, fee final, medicine final, treatment final, grand total, created at), and sums, groups and buckets in Java (hour of day, day, diagnosis entry).
*Why*: H2 in MySQL mode has awkward date-bucketing functions, diagnosis splitting needs code anyway, and the volumes are small. Simple `COUNT`/`SUM` queries are used where they suffice.
*Alternative*: native SQL with date functions. Faster at scale, but database-specific and harder to test; revisit if a clinic exceeds tens of thousands of bills per month.

### Figure definitions in code, in one place
`DashboardDefinitions` (backend) implements the shared definitions from the foundation spec:
- **Revenue** = Σ `grandTotal` of PAID bills by `createdAt`.
- **Split** = Σ `doctorFeeFinal`, `medicineTotalFinal`, `treatmentTotalFinal` of those bills.
- **Discounts** = Σ (`doctorFee − doctorFeeFinal`) + (`medicineTotal − medicineTotalFinal`) + (`treatmentTotal − treatmentTotalFinal`).
- **Waiting time** = `inProgressAt − checkedInAt`; **consultation time** = `servedAt − inProgressAt`. Both ignore entries missing a timestamp and negative values.
- **New patient** = the patient's earliest `servedAt` at this clinic falls in the period.

The frontend keeps the matching tooltip texts in `features/dashboard/definitions.ts`, written in simple, direct words (short sentences, no formulas). Averages also return their record count so the UI can say "average of 42 patients". Unit tests cover each definition, including the split adding up to revenue.

### Permissions, role and landing
- `Permissions.DASHBOARD_DOCTOR_VIEW` and `DASHBOARD_OWNER_VIEW`, created in `DataInitializer`; granted to DOCTOR and to a new OWNER system role only when the permission is first created (same pattern as `CLINICAL_TERMS_MANAGE`).
- A demo `owner` user (OWNER only, `password123`) is seeded for HMA001.
- The index route renders a small `HomeRedirect`: `/dashboard` if the user has either permission, otherwise the current `/patients`.
- `/dashboard` is guarded by "either permission" (`ProtectedRoute` only takes one `requiredPermission` today; it gets a new `anyPermission?: string[]` prop).
- Tab and period live in the URL (`/dashboard?tab=clinic&period=this-month`): switching tabs keeps the period, reload keeps the view, and links can be shared.

### Frontend structure
`features/dashboard/{pages/DashboardPage.tsx, components/*, hooks/useDashboardCard.ts, services/dashboardService.ts, types.ts, definitions.ts}`.
- Each card uses React Query (`queryKey: ['dashboard', card, period]`), with `refetchOnWindowFocus` on and `refetchInterval: 60_000` only for TODAY. Requests use `suppressSnackbar` so a failing card shows its own error, not a global toast.
- A shared `StatCard` shows value, comparison chip (▲ +12% / ▼ −5% / "new"), info tooltip and click target.
- The drill-down opens in a side drawer (full screen on phones) with a simple table.
- Grid: 12 columns on desktop, 6 on tablet, 1 below `sm`.

### Charts: `@mui/x-charts`
Line chart (revenue and patients over time, with a faint previous-period series), bars for the split, and a heat strip for busy hours (a styled 24-cell row; no chart needed).
Version 7 (`^7.29.1`) is used: it supports MUI v7, while v8's type files need TypeScript 5 and this app is on TypeScript 4.9.
*Why*: it renders with the app's MUI theme and typography, so there's no second design language; it's maintained by the MUI team. Check the version matches MUI v7 when installing.
*Alternative*: Recharts. Mature and small, but needs manual theming to match.

## Risks / Trade-offs

- **Bills are dated by creation, not payment.** There is no `paidAt`; a bill paid days later counts on its creation day. → State this in the Revenue tooltip; add `paidAt` in a later phase if owners need cash-by-day.
- **Timestamp time-zone quirk** (a known 5.5-hour offset on some visit times). → Use queue timestamps and bill `createdAt`, which are written by the server in its zone. Test a late-evening check-in to make sure it lands on the right day and hour.
- **Free-text diagnoses** make top-diagnosis counts noisy (spelling variants). → Normalise case and whitespace, and split on `,`/`;`/new line. Accuracy improves as doctors pick from the clinical term suggestions.
- **Missing timestamps** on old queue entries (before check-in tracking) would skew averages. → Exclude entries without both timestamps; averages show "—" when there are none.
- **Performance** if a clinic grows large. → Projections are period-bounded and indexed by tenant; revisit with native aggregates if needed.
- **Doctor-owner confusion** between "my fees" and "clinic revenue". → Distinct tab names, and a scope line under each tab title ("Only your patients" / "All doctors").

## Migration Plan

- There's no schema migration: two permissions and one role are seeded on startup, idempotently. Hibernate adds nothing new unless `paidAt` is added later.
- Existing doctors log in again to get `DASHBOARD_DOCTOR_VIEW`.
- A clinic's real owner is created as a user with the OWNER role. A doctor who owns the clinic gets OWNER added to their roles in user management.
- Rollback: remove the route and sidebar item; the seeded permissions and role are harmless.

## Open Questions

None left. Decided with the user on 2026-12-21, after the mockup review:
- The top summary bar's "charity" now also includes treatment discounts (`BillRepository.sumCharityByDoctorAndDate`), so it matches the dashboard's "Discounts given".
- ADMIN does not see the Clinic tab. An owner can give an admin the OWNER role if wanted.
- One time zone per clinic: the server's, or `app.timezone` when set.
- Comparison chips only on the main figures (see the foundation spec); grey for figures with no clear "better" direction.
