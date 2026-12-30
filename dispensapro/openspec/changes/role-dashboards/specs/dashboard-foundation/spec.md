## ADDED Requirements

### Requirement: Dashboard roles and permissions
The system SHALL provide an OWNER system role and two permissions: `DASHBOARD_DOCTOR_VIEW`, granted to the DOCTOR role, and `DASHBOARD_OWNER_VIEW`, granted to the OWNER role. The permissions SHALL be granted to these roles once, when the permission is first created, so that a later change made by an administrator is not undone on restart. Dashboard endpoints SHALL refuse users without the matching permission with 403.

#### Scenario: Doctor sees only My day
- **WHEN** a user with only the DOCTOR role opens the Dashboard
- **THEN** the My day tab is shown and there is no Clinic tab

#### Scenario: Owner who is not a doctor
- **WHEN** a user with only the OWNER role opens the Dashboard
- **THEN** the Clinic tab is shown and there is no My day tab

#### Scenario: Doctor who owns the clinic
- **WHEN** a user holds both the DOCTOR and OWNER roles
- **THEN** both tabs are shown, with My day first

#### Scenario: Other roles
- **WHEN** a nurse, pharmacist, receptionist or admin without either permission signs in
- **THEN** there is no Dashboard item in the side menu, opening `/dashboard` shows the access-denied page, and the dashboard endpoints answer 403

#### Scenario: Permission removed by an administrator
- **WHEN** an administrator removes `DASHBOARD_DOCTOR_VIEW` from the DOCTOR role and the backend restarts
- **THEN** the permission is not granted again

### Requirement: Landing page
After signing in, a user who can see at least one dashboard tab SHALL land on the Dashboard. Other users SHALL keep their current landing page.

#### Scenario: Doctor signs in
- **WHEN** a doctor signs in
- **THEN** the Dashboard opens on the My day tab

#### Scenario: Nurse signs in
- **WHEN** a nurse signs in
- **THEN** the landing page is unchanged

### Requirement: Time periods with comparison
Each tab SHALL offer the periods Today, This week, This month and Last month, defaulting to Today. Weeks SHALL start on Monday. The main figures SHALL be shown with the change against the previous period of the same kind (yesterday, last week, the month before), as a percentage and arrow. The main figures are: Patients seen and Fees earned on My day; Revenue, Patients seen and Average waiting time on Clinic. Other figures show no comparison. The comparison SHALL be green when the change is better and red when it is worse (for waiting time a drop is better); for figures where neither direction is clearly better (for example discounts or no-shows, if they get a comparison later) it SHALL be grey. Periods up to "now" SHALL be compared with the same elapsed part of the previous period. When the previous value is zero the comparison SHALL read "new" instead of a percentage, and when both are zero no comparison is shown. All dates and times SHALL use the clinic's local time.

#### Scenario: This month compared fairly
- **WHEN** an owner views This month on 15 March at 11:00
- **THEN** revenue is compared with 1 February 00:00 to 15 February 11:00, not with the whole of February

#### Scenario: The selected dates are always shown
- **WHEN** a user picks This week on Sunday 21 December
- **THEN** the dates "Mon 15 – Sun 21 Dec" are shown next to the period selector

#### Scenario: The comparison says what it compares with
- **WHEN** revenue for This month (1–15 Mar) is 12% higher than 1–15 Feb
- **THEN** the comparison reads "▲ 12% vs 1–15 Feb", never only "vs last month"

#### Scenario: Last month
- **WHEN** an owner views Last month in March
- **THEN** February is compared with the whole of January

#### Scenario: Waiting time drops
- **WHEN** average waiting time is 21 min and was 24 min for the compared dates
- **THEN** the comparison reads "▼ 3 min" in green

#### Scenario: Secondary figure
- **WHEN** Discounts given, Paid bills, Average bill, No-shows or Average consultation time is shown
- **THEN** it has no comparison chip, only its value and its note or info icon

#### Scenario: Nothing to compare with
- **WHEN** a figure is 5 and the previous period was 0
- **THEN** the comparison reads "new"

#### Scenario: Period kept while switching tabs
- **WHEN** a doctor-owner picks This week on My day and switches to Clinic
- **THEN** Clinic also shows This week

### Requirement: Explain how figures are worked out
The Dashboard SHALL never leave the user guessing how a figure or comparison was worked out. Wherever the meaning is not obvious from the label, an info icon or a one-line note SHALL say it in simple, direct words: short sentences, no jargon, no formulas. In particular:
- The period selector SHALL show the exact dates of the selected period, and its info icon SHALL say: "Weeks start on Monday. Today, This week and This month run up to now."
- Each comparison SHALL name the dates it is compared with (for example "vs 1–15 Feb" or "vs yesterday by 11:00"), and hovering or focusing it SHALL say: "Compared with the same days last month, up to the same time, so the comparison is fair."
- Last month SHALL say "vs all of January" (a whole month against a whole month).
- Averages SHALL say how many records they are based on (for example "Average of 42 patients").
- Figures that leave some records out SHALL say what is left out (for example "Unpaid and void bills are not counted").
- The unpaid figure SHALL have an info icon: "Bills from this period that are still due. Not counted in revenue."
- Charts and the busiest-hours strip SHALL show the exact value on hover, focus or tap (for example "17:00–18:00 · 64 check-ins"), and the strip SHALL say in words which hours are busiest (for example "Darkest = most check-ins (17:00–19:00)").
- On a phone the same info icons and notes SHALL be shown as on desktop; none are dropped to save space.

#### Scenario: Comparison explained
- **WHEN** a doctor hovers over or focuses "▲ 20% vs yesterday by 11:00" on Patients seen
- **THEN** a tooltip reads "Compared with yesterday, up to the same time, so the comparison is fair."

#### Scenario: Average explained
- **WHEN** average waiting time is shown for This week
- **THEN** it reads, for example, "18 min · average of 42 patients"

#### Scenario: No unexplained numbers
- **WHEN** any figure on either tab is reviewed
- **THEN** its label, note or info icon is enough to know what was counted and over which dates

### Requirement: Figure definitions
Every figure SHALL have an info icon whose tooltip gives its definition in plain words, using these shared definitions:
- **Revenue**: grand total of paid bills, dated by the bill's creation time; void and unpaid bills are excluded.
- **Discounts given**: the amount taken off paid bills by the doctor fee, medicine and treatment discounts.
- **Average bill**: revenue divided by the number of paid bills.
- **Patients seen**: queue entries marked served in the period.
- **Waiting time**: from check-in to the start of the consultation.
- **Consultation time**: from the start of the consultation to served.
- **New patient**: a patient whose first served visit at this clinic is in the period; otherwise **returning**.

#### Scenario: Definition shown
- **WHEN** the user hovers over or focuses the info icon next to Revenue
- **THEN** the tooltip reads "Paid bills only, by bill date. Unpaid and void bills are not counted."

### Requirement: Click-through
Every figure that counts records SHALL open the matching list (for example the queue, visits, bills or patients for that period) or a drill-down panel listing them. Figures that are averages or percentages SHALL open the records they are calculated from.

#### Scenario: Open the bills behind revenue
- **WHEN** an owner clicks Revenue for This month
- **THEN** a list of this month's paid bills is shown (date, patient, doctor, total)

### Requirement: Phone layout
The Dashboard SHALL be usable on a phone: below the tablet breakpoint, cards SHALL stack in one column, the period selector SHALL stay reachable at the top with all four choices visible without scrolling, tables SHALL scroll sideways (never up and down inside the card) instead of squeezing, and charts SHALL keep readable labels.

#### Scenario: Owner on a phone
- **WHEN** an owner opens the Clinic tab on a 390 px wide screen
- **THEN** every card is readable without zooming and the page only scrolls vertically, except inside tables

### Requirement: Loading, empty and error states
Each card SHALL show its own loading placeholder, an empty state when there is no data in the period (for example "No paid bills this week"), and an error with a Retry button if its data fails to load, without blocking the other cards. Data SHALL refresh when the period changes, when the user returns to the page, and every 60 seconds while the Today period is shown.

#### Scenario: One card fails
- **WHEN** the doctor performance data fails to load
- **THEN** that card shows an error with Retry and the other cards still show their figures

#### Scenario: Quiet day
- **WHEN** no bills were paid today
- **THEN** the money card shows 0 with "No paid bills today" and no comparison arrow if yesterday was also 0

### Requirement: Read-only and tenant-scoped
Dashboards SHALL never change data, and every figure SHALL include only the signed-in user's clinic.

#### Scenario: Another clinic's data
- **WHEN** two clinics have bills on the same day
- **THEN** each clinic's owner sees only their own clinic's revenue
