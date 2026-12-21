## 0. Before coding

- [x] 0.1 Visual mockup of My day and Clinic (desktop and phone) reviewed with the user
- [x] 0.2 User confirms the figure definitions and the open questions in design.md

## 1. Backend: access

- [x] 1.1 Add `Permissions.DASHBOARD_DOCTOR_VIEW` and `DASHBOARD_OWNER_VIEW`
- [x] 1.2 `DataInitializer`: create the permissions, the OWNER system role, grant DOCTOR → doctor view and OWNER → owner view once when each permission is first created; seed demo user `owner`
- [x] 1.3 Tests: grant happens once; removed permission is not re-granted on restart

## 2. Backend: periods and definitions

- [x] 2.1 Add optional `app.timezone` property and a `DashboardPeriod` helper (TODAY, THIS_WEEK, THIS_MONTH, LAST_MONTH → current and previous `[from, to)`, Monday weeks, same-elapsed-span comparison, short-month clamp)
- [x] 2.2 Add `DashboardDefinitions` (revenue, split, discounts, average bill, waiting and consultation time, new vs returning, diagnosis entry splitting)
- [x] 2.3 Unit tests: period boundaries (month end, Monday, 31st vs February), comparison rules ("new", both zero), split adds up to revenue, discounts include treatment, timestamps missing or negative ignored, diagnosis splitting and case folding

## 3. Backend: doctor endpoints

- [ ] 3.1 Projections/queries for the current doctor (queue now, served entries, paid bills, active consultations, uncalculated bills, completed consultations with diagnosis, first served time per patient)
- [ ] 3.2 `DashboardController` doctor endpoints: `queue`, `activity`, `money`, `unfinished`, `clinical`, `visits` (drill-down), all `DASHBOARD_DOCTOR_VIEW`, current user only
- [ ] 3.3 Tests: only own data across two doctors; tenant isolation; 403 without permission

## 4. Backend: owner endpoints

- [ ] 4.1 `money`, `revenue-series` (hourly/daily with previous series), `flow` (patients per day/hour, new/returning, waiting, no-shows, busy hours), `doctors` (per-doctor table with totals)
- [ ] 4.2 Drill-downs: paid bills, unpaid bills, visits (optionally per doctor), no-shows
- [ ] 4.3 Tests: whole-clinic totals, per-doctor rows and totals, doctors without activity omitted, unpaid excluded from revenue, tenant isolation, 403
- [ ] 4.4 Top summary bar: include treatment discounts in "charity" (`sumCharityByDoctorAndDate`), with a test

## 5. Frontend: foundation

- [ ] 5.1 Add `@mui/x-charts` (version compatible with MUI v7)
- [ ] 5.2 `features/dashboard` types, `dashboardService` (suppressSnackbar), `useDashboardCard` (React Query, 60 s refresh for Today, refetch on focus)
- [ ] 5.3 `ProtectedRoute` `anyPermission` prop; `/dashboard` route; sidebar item gated by either permission; `HomeRedirect` landing
- [ ] 5.4 `DashboardPage`: tabs by permission (My day first), scope line, period selector showing the exact dates with its info icon, tab and period in the URL
- [ ] 5.5 Shared `StatCard` (value, comparison chip naming the compared dates, info tooltip, "average of n" note, click), card loading/empty/error-with-Retry states, drill-down drawer (full screen on phones), `definitions.ts`

## 6. Frontend: My day

- [ ] 6.1 Queue now card (waiting, longest wait, next patient with Start consultation; Resume when in progress)
- [ ] 6.2 Activity and My money cards
- [ ] 6.3 Unfinished work list ("All caught up" when empty)
- [ ] 6.4 Clinical card (top 5 diagnoses, new vs returning)

## 7. Frontend: Clinic

- [ ] 7.1 Money card with split and unpaid figure; revenue chart with previous-period line
- [ ] 7.2 Patient flow card, patients chart, busy-hours strip
- [ ] 7.3 Doctor performance table (sortable, totals row, row opens visits)

## 8. Tests, docs, checks

- [ ] 8.1 Component tests: tabs per permission, period in URL kept across tabs, comparison chip states, card error does not block others, empty states, Start consultation navigation
- [ ] 8.2 Docs: dashboard endpoints in `doc/API-Documentation.md`; OWNER role and giving a doctor both roles in `doc/Authentication-Operations.md`
- [ ] 8.3 Manual: doctor, owner and doctor-owner see the right tabs; nurse sees none; figures match a hand count for one day
- [ ] 8.4 Manual: phone width (390 px) for both tabs
- [ ] 8.5 Manual: read every figure and comparison; each one says what was counted and over which dates, in plain words
