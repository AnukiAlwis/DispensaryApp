## ADDED Requirements

### Requirement: Money
The Clinic tab SHALL show, for the selected period: revenue (with comparison), its split into doctor fees, medicine and treatments (each after discount), discounts given, number of paid bills, average bill, and the total of unpaid (due) bills as a separate figure that is not counted in revenue.

#### Scenario: Revenue split
- **WHEN** this month's paid bills total 250,000, made of 120,000 doctor fees, 100,000 medicine and 30,000 treatments
- **THEN** the card shows revenue 250,000 with that split, and the split adds up to the revenue

#### Scenario: Unpaid bills are separate
- **WHEN** 15,000 of today's bills are still due
- **THEN** "Unpaid 15,000" is shown beside revenue and is not included in it

### Requirement: Revenue over time
The Clinic tab SHALL show a chart of revenue across the selected period: by hour for Today, by day for This week, This month and Last month, with the previous period shown as a faint comparison line.

#### Scenario: Month chart
- **WHEN** an owner views This month
- **THEN** the chart has one point per day so far, and last month's same days are shown for comparison

### Requirement: Patient flow
The Clinic tab SHALL show, for the selected period: patients seen and average waiting time (both with comparison), new and returning patients, and no-shows; a chart of patients seen per day (per hour for Today); and the busiest hours as a heat strip by hour of day (check-in times) for the period.

#### Scenario: Peak hours
- **WHEN** most check-ins this month were between 17:00 and 19:00
- **THEN** the busiest-hours strip highlights 17:00–19:00

#### Scenario: Waiting time
- **WHEN** this week's patients waited 10, 20 and 30 minutes from check-in to consultation start
- **THEN** average waiting time shows 20 min

### Requirement: Doctor performance
The Clinic tab SHALL show a table with one row per doctor who saw patients or had bills in the period: patients seen, revenue from their bills, doctor fees, discounts given, average consultation time and average waiting time, sortable by each column, with a totals row. Each row SHALL open that doctor's visits for the period.

#### Scenario: Two doctors compared
- **WHEN** Dr A saw 40 patients and Dr B 25 this month
- **THEN** both rows show, the totals row shows 65 patients, and the table can be sorted by revenue

#### Scenario: Doctor with no activity
- **WHEN** a doctor saw no patients and had no bills in the period
- **THEN** that doctor does not appear in the table

### Requirement: Whole-clinic scope
Every figure on the Clinic tab SHALL cover the whole clinic (all doctors), unlike the My day tab.

#### Scenario: Owner who is also a doctor
- **WHEN** a doctor-owner compares My day and Clinic for today
- **THEN** My day shows only their own patients and Clinic shows all doctors, including them
