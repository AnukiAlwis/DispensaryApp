## ADDED Requirements

### Requirement: Own figures only
Every figure on the My day tab SHALL be limited to the signed-in doctor: their queue, their visits and consultations, and bills for their prescriptions. The tab SHALL NOT accept another doctor's id.

#### Scenario: Two doctors
- **WHEN** Dr A and Dr B both see patients today
- **THEN** Dr A's My day shows only Dr A's patients, fees and discounts

### Requirement: Queue now
The tab SHALL show the doctor's current queue regardless of the selected period: number of patients waiting (checked in), the longest current wait, and the next patient (queue number, name, waiting time) with a Start consultation button that opens the consultation workspace for that patient. While a consultation is in progress the card SHALL show "In consultation with <name> for <n> min" with a Resume button instead.

#### Scenario: Patients waiting
- **WHEN** three patients are checked in for the doctor, the earliest at 09:10, and it is 09:40
- **THEN** the card shows 3 waiting, longest wait 30 min, and the earliest patient as next

#### Scenario: Start the next patient
- **WHEN** the doctor clicks Start consultation
- **THEN** the consultation workspace opens for that patient, as if started from the queue

#### Scenario: Nobody waiting
- **WHEN** no patient is checked in
- **THEN** the card shows "No one waiting" and no button

### Requirement: Activity in the period
The tab SHALL show, for the selected period: patients seen (with comparison) and average consultation time (with the number of patients it is based on, no comparison).

#### Scenario: Patients seen today
- **WHEN** the doctor served 12 patients today and 10 by the same time yesterday
- **THEN** the card shows 12 and "+20% vs yesterday"

### Requirement: My money
The tab SHALL show, for the selected period: the doctor's fees earned (with comparison) (the doctor fee after discount on paid bills for their prescriptions) and discounts given (doctor fee, medicine and treatment discounts on those bills; no comparison).

#### Scenario: Fees and discounts
- **WHEN** the doctor has two paid bills today with doctor fees of 1,000 and 1,500, the second with a 20% doctor discount
- **THEN** fees earned is 2,200 and discounts given includes 300

### Requirement: Unfinished work
The tab SHALL list, regardless of period, the doctor's consultations that are still in progress or were started and not completed, and visits whose bill has prescription items but was never calculated, oldest first, each opening the consultation or bill.

#### Scenario: Forgotten consultation
- **WHEN** the doctor started a consultation yesterday and never completed it
- **THEN** it appears under Unfinished work with the patient name and how long ago it was started, and clicking it resumes the consultation

#### Scenario: Nothing unfinished
- **WHEN** everything is completed
- **THEN** the card shows "All caught up"

### Requirement: Clinical picture
The tab SHALL show, for the selected period: the top 5 working diagnoses of the doctor's completed consultations (case-insensitive, trimmed; when a diagnosis text lists several entries separated by commas, semicolons or new lines, each entry counts), with counts, and the number of new and returning patients seen.

#### Scenario: Top diagnoses
- **WHEN** this month's completed consultations have the working diagnoses "Gastritis", "gastritis, GERD" and "Viral fever"
- **THEN** the list shows Gastritis 2, GERD 1, Viral fever 1

#### Scenario: New and returning
- **WHEN** the doctor saw 8 patients this week, 3 of them for the first time at this clinic
- **THEN** the card shows 3 new and 5 returning
