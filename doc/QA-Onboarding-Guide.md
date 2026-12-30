# DispensaPro: QA Onboarding Guide

Welcome to the team. This guide explains what DispensaPro does, who uses it, what each person is allowed to do, and how to start testing it.

Read it from top to bottom once. After that, use it as a reference.

---

## 1. What is DispensaPro?

DispensaPro is a web application for running a small medical clinic that also has its own pharmacy. In Sri Lanka this kind of clinic is often called a **dispensary**.

It covers the whole patient visit in one place:

1. The patient arrives and is put in the doctor's queue.
2. The doctor examines the patient and writes notes and a prescription.
3. The doctor works out the bill (doctor fee, treatments, medicines, discounts).
4. The pharmacist prepares the medicines, takes payment and hands them over.

It also covers the clinic's medicine stock and gives doctors and owners dashboards with figures for the day, week or month.

**One system, many clinics.** Several clinics can use the same system, and each clinic only sees its own data. In the code a clinic is called a **tenant**. The demo clinic is **HMA001** ("Himalaya Medical Associates").

**Money** is shown in Sri Lankan rupees (LKR).

---

## 2. Words you will see

| Word | What it means |
|---|---|
| Tenant | One clinic. Each clinic's data is kept separate from the others. |
| Patient | A person registered at the clinic. |
| Queue entry | A patient's place in a doctor's queue for a day, with a queue number. |
| Check-in | Marking that a booked patient has actually arrived and is waiting. |
| Visit | One trip to the clinic by a patient. Each visit gets one prescription and one bill. |
| Consultation | The doctor's session with the patient, done on the **Consults** page. |
| Draft | The doctor's notes while a consultation is open. They are saved automatically. |
| Prescription | The list of medicines the doctor gives from the clinic's own pharmacy. |
| Outside prescription | Medicines the patient must buy elsewhere. They are printed but not billed. |
| Bill | Doctor fee + treatment charges + medicine cost, each with its own discount %. |
| Dispense | The pharmacist handing over the medicines. This lowers the stock. |
| Charity | The total of discounts given (shown in the summary bar). |
| Clinical terms | Word lists (symptoms, diseases) that are suggested while the doctor types. |
| Permission | A single thing a user is allowed to do, such as "edit patients". |
| Role | A named group of permissions, such as Doctor or Pharmacist. |

---

## 3. User roles

There are six built-in roles. A user can hold more than one role. For example, a doctor who owns the clinic holds both **Doctor** and **Owner**.

| Role | Who they are | What they mainly do |
|---|---|---|
| Receptionist | Front desk | Registers patients, adds visits, checks patients in. |
| Nurse | Clinic nurse | Registers and updates patients, manages visits and queues. |
| Doctor | Doctor | Sees patients, writes notes and prescriptions, sets bill discounts, sees "My day" dashboard. |
| Pharmacist | Pharmacy staff | Prepares and dispenses medicines, takes payment, manages medicine stock. |
| Admin | System administrator | Manages users and roles, and the clinical term lists. |
| Owner | Clinic owner | Sees the whole-clinic dashboard ("Clinic" tab). |

---

## 4. Permissions

The app does not check *roles* directly. It checks *permissions*. Each role is a bundle of permissions. If a user lacks a permission, the menu item or button is hidden, and opening the page by URL shows **Access denied**.

### 4.1 What each permission allows

| Permission | Allows the user to |
|---|---|
| PATIENT_VIEW | See the Patients page |
| PATIENT_EDIT | Add and edit patients |
| PATIENT_DELETE | Delete patients (no delete button exists in the UI yet) |
| VISIT_VIEW | See a patient's visits |
| VISIT_EDIT | Add and change visits |
| QUEUE_VIEW | See the queue |
| QUEUE_MANAGE | Manage the queue |
| QUEUE_CHECKIN | Check patients in (the **Check-In** button in the sidebar) |
| CONSULT_VIEW | Open the Consults page |
| CONSULT_CREATE | Start a consultation |
| CONSULT_EDIT | Change a consultation |
| DISCOUNTS_ADD | Change discount % on a bill |
| PRESCRIPTION_VIEW | Open the Dispensing page |
| PRESCRIPTION_DISPENSE | Dispense medicines (and see **Dispense & Billing** in the menu) |
| PHARMACY_VIEW | Open the Pharmacy pages (the menu also needs PHARMACY_MANAGE) |
| PHARMACY_MANAGE | Use Medicine Management, Distributors and Supply Management |
| BILL_VIEW, BILL_MANAGE | Billing (not given to any role by default) |
| USER_VIEW | See users (used for the doctor picker) |
| USER_MANAGE | Manage users |
| ROLE_MANAGE | Manage roles and permissions |
| CLINICAL_TERMS_MANAGE | Open Settings, and add words to the suggestion lists while typing |
| DASHBOARD_DOCTOR_VIEW | See the "My day" dashboard tab |
| DASHBOARD_OWNER_VIEW | See the "Clinic" dashboard tab |

### 4.2 Which role has which permission (default setup)

✔ = has it, blank = does not.

| Permission | Receptionist | Nurse | Doctor | Pharmacist | Admin | Owner |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| PATIENT_VIEW | ✔ | ✔ | ✔ | ✔ | ✔ | |
| PATIENT_EDIT | ✔ | ✔ | ✔ | | | |
| PATIENT_DELETE | ✔ | ✔ | ✔ | | | |
| VISIT_VIEW | ✔ | ✔ | ✔ | ✔ | | |
| VISIT_EDIT | ✔ | ✔ | ✔ | ✔ | | |
| QUEUE_VIEW | ✔ | | ✔ | | | |
| QUEUE_MANAGE | ✔ | ✔ | ✔ | | | |
| QUEUE_CHECKIN | ✔ | | | | | |
| CONSULT_VIEW / CREATE / EDIT | | | ✔ | | | |
| DISCOUNTS_ADD | | | ✔ | | | |
| PRESCRIPTION_VIEW | | | ✔ | ✔ | | |
| PRESCRIPTION_DISPENSE | | | | ✔ | | |
| PHARMACY_VIEW | | | ✔ | ✔ | | |
| PHARMACY_MANAGE | | | | ✔ | | |
| USER_VIEW | ✔ | ✔ | ✔ | ✔ | ✔ | |
| USER_MANAGE, ROLE_MANAGE | | | | | ✔ | |
| CLINICAL_TERMS_MANAGE | | | ✔ | | ✔ | |
| DASHBOARD_DOCTOR_VIEW | | | ✔ | | | |
| DASHBOARD_OWNER_VIEW | | | | | | ✔ |

### 4.3 What each role sees in the menu

| Role | Menu items |
|---|---|
| Receptionist | Patients, Check-In button |
| Nurse | Patients |
| Doctor | Dashboard (My day), Patients, Consults, Settings |
| Pharmacist | Patients, Pharmacy (Medicine Management, Distributors, Supply Management), Dispense & Billing |
| Admin | Patients, Settings |
| Owner | Dashboard (Clinic) |

After login, doctors and owners land on the **Dashboard**. Everyone else lands on **Patients**.

> **Testing tip:** permissions are a rich source of bugs. For every screen, ask: "What happens if a user *without* this permission opens this page by typing the URL?" The answer should be the **Access denied** page, and the server should refuse the request too.

---

## 5. How a patient visit flows

This is the main path through the system. Learn it first, because most features hang off it.

```
 RECEPTIONIST                 DOCTOR                         PHARMACIST
 ────────────                 ──────                         ──────────
 1. Register patient
        │
 2. Add visit (pick doctor)
    → queue number given
    → queue status BOOKED
        │
 3. Check in when patient
    arrives
    → CHECKED_IN_WAITING ───► 4. Start consulting
                                 → IN_PROGRESS
                                     │
                              5. Notes, investigations,
                                 treatments, prescription
                                     │
                              6. Calculate bill,
                                 set discounts
                                     │
                              7. Complete consultation
                                 → SERVED, prescription ISSUED ──► 8. Prepare medicines
                                                                       │
                                                                    9. Dispense
                                                                       → stock goes down
                                                                       → DISPENSED
                                                                       │
                                                                   10. Take payment
                                                                       → bill PAID
```

### Statuses you will meet

| Thing | Possible statuses |
|---|---|
| Queue entry | BOOKED → CHECKED_IN_WAITING → IN_PROGRESS → SERVED (also NO_SHOW, REMOVED) |
| Visit | OPEN, CLOSED, CANCELLED |
| Consultation | ACTIVE, COMPLETED, ABANDONED |
| Prescription | STARTED, ISSUED, DISPENSED, CANCELLED |
| Bill | DUE, PAID, VOID |
| Medicine stock | IN_STOCK, REORDER_NEEDED, UNAVAILABLE |
| Patient allergies | Not yet asked, No known allergies, Has allergies |

---

## 6. Features, screen by screen

### 6.1 Login

- Fields: **Username** and **Password**. The Login button stays disabled until both are filled in.
- The clinic code is not typed in. It comes from the web address (for example `hma001.example.com` means clinic HMA001). On your own computer (`localhost`) it is always **HMA001**, shown as small text on the page.
- You stay logged in. The app refreshes your session in the background. If that fails, you are sent back to the login page.
- Log out with the button in the top-right corner.

### 6.2 Top bar and "Today's Summary" bar

- **Top bar:** your name, your position (for example Doctor) and the logout button.
- **Today's Summary bar:** shown on every page and refreshed every 30 seconds. It shows four figures for *today*:
  - **Patients Waiting:** your patients who are checked in and waiting.
  - **Patients Served:** your patients seen today.
  - **Total Income:** the total of your **paid** bills.
  - **Total Charity:** the total discounts on your **paid** bills created today. It should match "Discounts given" on the doctor's dashboard for Today.
- These figures are worked out for the logged-in user *as a doctor*. Other roles will usually see zeros.

### 6.3 Patients

- A table of patients: name, age and gender, contact number, status.
- Search box (filters as you type).
- **Add / Edit patient** (needs PATIENT_EDIT):

| Field | Rules |
|---|---|
| First name, Last name | Required |
| Date of birth | Required, must be in the past. Age is worked out from it. |
| Gender | Male / Female / Other |
| Contact number | Required. Format `0XXXXXXXXX` or `+94XXXXXXXXX` |
| Address | Optional |
| Allergy status | Not yet asked / No known allergies / Has allergies. "Has allergies" needs at least one allergy, one per line. |

- A patient with the same first name, last name and phone as an existing one is refused.
- **View Visits** (row button) opens that patient's Visits page.

### 6.4 Visits and the queue

- The Visits page is **not in the menu**. Open it from **Patients → View Visits**, or from the doctor's dashboard.
- It shows the patient's details, a **Today's Visit** card and a **Visit History** table.
- **Add Visit:** choose a doctor. The patient gets a queue number and is BOOKED in that doctor's queue.
- **Check-In** (receptionist, button at the bottom of the menu): search for the patient by name or phone, pick them and confirm. The status changes from BOOKED to CHECKED_IN_WAITING. Only BOOKED patients can be checked in.

### 6.5 Consults (the doctor's workspace)

This is the largest and most important screen.

**Starting.** The doctor does not pick a patient from a list. The page shows the **next patient waiting** with a **Start Consulting** button. If no one is waiting, it says so and offers Refresh. The doctor can also start the next patient from the dashboard's "Queue now" card.

**Patient context panel.** While consulting, the doctor sees:
- patient details and allergies (allergies can be edited here)
- a social summary and a history summary (saved automatically; history changes are kept and can be viewed)
- a **Previous visits** timeline showing what was written and prescribed on earlier visits

**Tabs** (with Previous / Next buttons):

| Tab | What the doctor enters |
|---|---|
| Preliminary Diagnosis | Presenting complaint, examination findings, working diagnosis |
| Investigations | Tests to do, with notes (warns about duplicates) |
| Treatments | Treatments with an optional fee, plus advice to the patient (printed, not billed) |
| Prescription | Medicines from the clinic's stock: dosage, frequency, days. Quantity is worked out automatically. |
| Outside Prescription | Medicines to buy elsewhere: drug, dose, days, notes |

**Word suggestions.** While typing in the complaint, findings, diagnosis and history fields, the app suggests words from the clinic's lists after 2 letters (up to 8 suggestions). Users with CLINICAL_TERMS_MANAGE can add a new word straight from the suggestion list.

**Auto-save.** Notes save about 1.5 seconds after the doctor stops typing. A small indicator shows *Unsaved changes…*, *Saving…*, *Draft saved HH:mm*, or an error with Retry. There is also a **Save draft** button.

**Billing & Discounts.**
1. Click **Confirm Prescription & Calculate Bill**.
2. The bill shows doctor fee, treatment charges and medicine cost, each with its own **Discount %** (0 to 100).
3. If the prescription or treatments change afterwards, the total is marked as outdated and the doctor must **Recalculate**.

**Completing.** **Complete consultation** stays disabled until the bill is calculated and up to date and the draft is saved. The reason is shown under the button. When done, the doctor can **print** the consultation.

### 6.6 Dispense & Billing (pharmacist)

The page has three parts:

- **Currently Serving:** the patient being served now, with how long they have waited.
- **Up Next:** prescriptions waiting, each with **View** and **Dispense**.
- **Billing Pending:** dispensed prescriptions still to be paid, with **Complete Billing**.

**Preparing medicines.** The preparation window lists each medicine with its quantity and current stock (red if there is not enough). Click a line to move it from *Not started* → *Started* → *Ready to dispense*. **Dispense** is enabled only when every line is ready.

**Not enough stock.** The whole dispense is refused with a message naming the medicines. Nothing is half dispensed.

**Billing.** Shows doctor fee, medicine total, treatments, the discounts set by the doctor (read-only) and the grand total. Enter **Amount received** to see the change to give back. Completing marks the bill as PAID. A print button is available.

### 6.7 Pharmacy

- **Medicine Management:** list of medicines (name, form, strength, unit, stock, reorder level, price), with search and a stock-status filter. Stock turns red when it reaches the reorder level. **Register New Medicine** form: name (required), form (Tablet / Capsule / Syrup / Ointment), strength (numbers only), unit, sell price (more than 0, at most 10,000), quantity (0 or more), reorder level (1 or more).
- **Distributors:** list of medicine suppliers with search. **Add New Distributor** needs name, contact number and address.
- **Supply Management:** not built yet; the page is blank.

### 6.8 Dashboard

Two tabs, each shown only with its permission:

- **My day (doctor):** queue now, unfinished work, patients seen, average consultation time, fees earned, discounts given, new vs returning patients, top 5 diagnoses.
- **Clinic (owner):** revenue (split into doctor fees, medicine, treatments), discounts, paid and unpaid bills, average bill, revenue over time chart, patient flow, average waiting time, no-shows, busiest hours, and a table comparing doctors.

**Period** can be Today, This week, This month or Last month (weeks start on Monday). Small chips compare each figure with the previous period of the same length. Many figures can be clicked to show the records behind them.

### 6.9 Settings

Only for users with CLINICAL_TERMS_MANAGE (doctor, admin). It manages the two suggestion lists:
- **Symptoms:** used in presenting complaint and examination findings
- **Diseases:** used in working diagnosis and history summary

You can add one word or paste many (separated by commas or new lines), and edit or delete words. Deleting a word stops it being suggested but does not change notes already written.

---

## 7. Getting started with QA

### 7.1 Where the app runs

| What | Address |
|---|---|
| Web app | http://localhost:3005 |
| API (server) | http://localhost:8080 |
| Database console | http://localhost:8080/h2-console (JDBC URL `jdbc:h2:file:./data/dispensary`, user `sa`, no password) |

If you need to run it yourself (needs Java 21 and Node.js; ask the team for help the first time):

```bash
# Terminal 1: the server
cd dispensary
./mvnw spring-boot:run        # on Windows: mvnw.cmd spring-boot:run

# Terminal 2: the web app
cd dispensapro
npm install                   # first time only
npm start
```

### 7.2 Test accounts

All demo accounts are in clinic **HMA001** and use the password **`password123`**.

| Username | Role | Notes |
|---|---|---|
| receptionist | Receptionist | Use to register and check in patients |
| nurse | Nurse | |
| doctor | Doctor | Doctor fee is LKR 1,500 |
| pharmacist | Pharmacist | |
| admin | Admin | |
| owner | Owner | Dashboard only |

**Tip:** use two different browsers (or a normal and a private window) to be logged in as two roles at once, for example receptionist and doctor.

### 7.3 Test data

- The server creates the demo clinic, roles and users automatically on every start. Your patients, visits and medicines stay saved between restarts.
- There are no demo patients or medicines. Create your own: log in as **pharmacist** to add medicines, then as **receptionist** to add patients.
- Ask the team before deleting the database files (`dispensary/data/`). That wipes all data.

### 7.4 Your first week: suggested plan

**Day 1: learn the happy path.** Do the full visit flow from section 5, end to end, as the right user at each step:
- [ ] Pharmacist: add 3 medicines (one with low stock)
- [ ] Receptionist: register a patient, add a visit with the doctor, check the patient in
- [ ] Doctor: start consulting, fill every tab, add 2 medicines, calculate the bill, add a discount, complete, print
- [ ] Pharmacist: prepare, dispense, take payment
- [ ] Check that stock went down by the right amount
- [ ] Check the summary bar and dashboards changed as expected

**Day 2: roles and permissions.** For each of the six users:
- [ ] Note which menu items appear and compare with section 4.3
- [ ] Type the address of a page they should *not* see (for example `/consults` as pharmacist) and confirm **Access denied**

**Day 3: forms and rules.** For the patient, medicine and distributor forms:
- [ ] Leave required fields empty
- [ ] Wrong formats (phone `12345`, letters in strength, price 0 or 20,000)
- [ ] Future date of birth
- [ ] The same patient twice
- [ ] Discount below 0 and above 100

**Day 4: edge cases.** Ideas to try:
- [ ] Dispense more of a medicine than is in stock
- [ ] Change the prescription after calculating the bill; can you still complete without recalculating?
- [ ] Refresh the browser in the middle of a consultation; are the notes still there?
- [ ] Two patients checked in; is the right one offered first?
- [ ] A patient who needs no medicine; can the consultation still be completed?
- [ ] A booked patient who never arrives
- [ ] Payment amount less than the total
- [ ] Leave the app idle for more than 10 minutes, then click something

**Day 5: numbers.** Work out the bill and dashboard figures by hand and compare:
- [ ] Bill total = (doctor fee − discount) + (treatments − discount) + (medicines − discount)
- [ ] Dashboard "Patients seen", "Fees earned" and "Discounts given" for today match what you did

### 7.5 Things already known

These are known gaps or suspected issues. Confirm them and log them if they are not already logged, but don't spend long on them:

- **Supply Management** page is blank (not built yet).
- **Wrong password at login** comes back as a server error ("Something went wrong: …"), maybe with two error messages, instead of a clean "wrong username or password".
- **Patient search** says "name or phone number" but only searches names.
- The patient **Status** column always shows ACTIVE.
- There is no way to delete a patient, or to edit or delete a medicine or distributor.
- Prescription lines cannot be edited or deleted once added ("Coming Soon").
- The **Check-In** button on the Visits page probably does not open the check-in window. Use the one in the menu.
- The Visits page is not in the menu.
- The doctor cannot choose which waiting patient to see; it is always the next one.
- **Retry** on the "Starting consultation" screen does nothing.
- On Dispensing, the "Dispensed Date & Time" column in Billing Pending shows the time the prescription was *issued*.
- Typo on Medicine Management: "Unit Of **Mesurement**".
- Gender is not marked as required on the patient form, but the server requires it.
- The summary bar shows doctor figures to every role.
- No screen to mark a patient as no-show, remove them from the queue, or cancel a bill.
- The user and role management screens exist in the code but cannot be reached from the menu.

### 7.6 How to report a bug

Write each bug so someone else can see it happen without asking you questions:

```
Title:       Short and specific
             e.g. "Dispense allowed when stock is 0 for Paracetamol"

Logged in as:  pharmacist
Steps:
  1. ...
  2. ...
  3. ...
Expected:    What should happen
Actual:      What happened (copy any error message exactly)
Severity:    Critical / High / Medium / Low
Attachments: Screenshot or screen recording
             Browser console errors (F12 → Console), if any
```

**Severity guide:**

| Severity | Meaning | Example |
|---|---|---|
| Critical | Wrong money, wrong medicine, data lost, or the main flow is blocked | Stock not reduced after dispense; notes saved to the wrong patient |
| High | A main feature fails, but there is a workaround | Cannot check in from the Visits page |
| Medium | Wrong behaviour in a less common case | Search misses some patients |
| Low | Looks wrong but works | Spelling mistakes, misaligned buttons |

Anything touching **money, medicines, stock, or one patient's data showing for another patient** is at least High. In a clinic these mistakes can harm people.

### 7.7 Useful extras

- `doc/API-Documentation.md`: list of server endpoints, if you want to test the API directly.
- `doc/postman/`: Postman collections for login and user management.
- Press **F12** in the browser and open the **Network** tab to see each request the app makes and the server's reply. This helps tell whether a bug is in the screen or in the server.
