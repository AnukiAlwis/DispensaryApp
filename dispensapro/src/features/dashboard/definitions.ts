// What each figure counts, in plain words. These match the backend's DashboardDefinitions:
// change both together.

export const DEFINITIONS = {
  // My day
  queueNow: "Patients checked in for you today and not yet seen. The longest wait counts from check-in.",
  patientsSeenMine: "Your patients marked served in this period.",
  consultationTime: "From the start of the consultation to served. Patients without both times are left out.",
  feesEarned: "Your doctor fee after discount, on your paid bills. Bills count on the day they were created.",
  discountsMine: "Doctor fee, medicine and treatment discounts on your paid bills.",
  unfinished:
    "Consultations you started and didn't complete, and bills with medicines that were never calculated. Oldest first.",
  topDiagnoses:
    "Working diagnoses of your completed consultations. A diagnosis listing several (for example \"Gastritis, GERD\") counts each one. Capital letters don't matter; spelling does.",
  newVsReturningMine: "New: their first visit at this clinic was in this period. Everyone else is returning.",

  // Clinic
  revenue: "Paid bills only, by bill date. Unpaid and void bills are not counted.",
  revenueSplit: "Doctor fees, medicine and treatments after their discounts. Together they add up to revenue.",
  discounts: "Doctor fee, medicine and treatment discounts on paid bills.",
  paidBills: "Bills marked paid, by the date the bill was created.",
  averageBill: "Revenue divided by the number of paid bills.",
  unpaid: "Bills from this period that are still due. Not counted in revenue.",
  revenueChart: "Paid bills per day (per hour for Today). The dashed line is the period it is compared with.",
  patientsSeen: "Patients marked served in this period, for all doctors.",
  newVsReturning: "New: their first visit at this clinic was in this period. Everyone else is returning.",
  waitingTime: "From check-in to the start of the consultation. Patients without both times are left out.",
  noShows: "Patients booked for a day in this period and marked as no-show.",
  patientsPerDay: "Patients marked served, per day (per hour for Today).",
  busiestHours: "Check-ins by hour of day, added up over every day in this period.",
  doctorTable:
    "Revenue, fees and discounts come from each doctor's paid bills. Patients and times come from the patients they served. Doctors with no patients and no bills in this period are not listed.",
} as const;
