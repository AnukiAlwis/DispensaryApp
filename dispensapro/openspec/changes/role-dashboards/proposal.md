## Why

Doctors and clinic owners have no single place to see how the day and the business are going. A doctor has to piece together the queue, unfinished consultations and their earnings from several screens, and an owner cannot see revenue, discounts, patient flow or per-doctor performance at all without asking staff. A dashboard per role answers each person's daily questions at a glance, and every number leads to the list behind it, so it changes what they do today.

## What Changes

- **New Dashboard page** (new side-menu item, becomes the landing page after login for users who can see a dashboard) with up to two tabs:
  - **My day** for doctors: queue now (waiting count, longest wait, next patient with Start consultation), today so far (patients seen, average consultation time), my money (own fees and discounts given), unfinished work (open consultations, bills not calculated), clinical (top diagnoses, new vs returning patients).
  - **Clinic** for owners: money (revenue split into doctor fees, medicine and treatments; discounts; average bill), patient flow (patients per day, peak hours, average waiting time, new vs returning), doctor performance (per doctor: patients, revenue, discounts, average consultation time).
- **Time periods**: Today, This week, This month, Last month; every figure is compared with the previous period of the same length (for example "+12% vs last month").
- **Definitions and click-through**: every figure has a short definition (info tooltip) and opens the list of records behind it.
- **Works on desktop and phone**: cards stack on small screens.
- **New Owner role** (system role) and two permissions: `DASHBOARD_DOCTOR_VIEW` (granted to DOCTOR) and `DASHBOARD_OWNER_VIEW` (granted to the new OWNER role). A doctor who owns the clinic is given both roles and sees both tabs; users can already hold several roles.
- **Privacy**: the My day tab only ever shows the signed-in doctor's own figures; per-doctor figures are only visible on the Clinic tab.
- **Read-only**: dashboards never change data.

| Who | Sees |
|---|---|
| Doctor | My day |
| Owner (not a doctor) | Clinic |
| Doctor who owns the clinic (DOCTOR + OWNER) | My day and Clinic |
| Nurse, pharmacist, receptionist, admin | No dashboard (unchanged landing page) |

### Non-goals (later phases)

- Stock and suppliers: low stock, expiring stock value, unpaid supplier invoices.
- Top medicines.
- Custom from–to date ranges.
- Anything needing data the system does not record yet: follow-up/review dates, clinic expenses (so no "profit" figure), targets.
- Exporting or printing dashboards; multi-clinic (cross-tenant) views.

## Capabilities

### New Capabilities

- `dashboard-foundation`: Dashboard page and tabs, OWNER role and dashboard permissions, landing page, time periods with previous-period comparison, figure definitions, click-through, phone layout, shared figure definitions (revenue, discount, waiting time, consultation time, returning patient).
- `doctor-dashboard`: the My day tab for the signed-in doctor.
- `owner-dashboard`: the Clinic tab for owners.

### Modified Capabilities

(none; there are no main specs yet)

## Impact

- **Backend**: new read-only dashboard endpoints and aggregate queries over bills, queue entries, visits and consultations; `Permissions` gains two constants; `DataInitializer` seeds the OWNER role and the permissions (granted once, when first created, like `CLINICAL_TERMS_MANAGE`); a demo `owner` user may be seeded.
- **Frontend**: new `features/dashboard` (page, cards, period selector, charts), `/dashboard` route guarded by either permission, sidebar item, default redirect after login for dashboard users. A chart library is added (see design).
- **Login response**: new permissions are exposed to the UI as usual.
- **Docs**: `doc/API-Documentation.md` (dashboard endpoints), `doc/Authentication-Operations.md` (OWNER role, giving a doctor both roles).
- **Existing users must log in again** to receive the new permissions.
