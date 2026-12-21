// Mirrors the backend DashboardDtos. Dates are clinic-local ISO strings without a zone.

export type PeriodKey = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "LAST_MONTH";

export interface PeriodInfo {
  period: PeriodKey;
  from: string;
  /** Not included: the range is [from, to). For periods that run up to now, to is "now". */
  to: string;
  previousFrom: string;
  previousTo: string;
  runsToNow: boolean;
  now: string | null;
}

export type ChangeKind = "UP" | "DOWN" | "SAME" | "NEW" | "NONE";

export interface Comparison {
  change: ChangeKind;
  /** Whole-number change; null for NEW and NONE. */
  percent: number | null;
  /** Current minus previous (minutes for waiting time). */
  difference: number;
}

export interface Average {
  minutes: number | null;
  count: number;
}

// ---- My day ----

export interface QueuePatient {
  queueId: string;
  queueNumber: number | null;
  patientId: string;
  patientName: string;
  minutes: number;
}

export interface DoctorQueue {
  now: string;
  waiting: number;
  longestWaitMinutes: number | null;
  next: QueuePatient | null;
  inConsultation: QueuePatient | null;
}

export interface DoctorActivity {
  period: PeriodInfo;
  patientsSeen: number;
  patientsSeenChange: Comparison;
  consultation: Average;
}

export interface DoctorMoney {
  period: PeriodInfo;
  feesEarned: number;
  feesEarnedChange: Comparison;
  discountsGiven: number;
  paidBills: number;
}

export type UnfinishedKind = "CONSULTATION_NOT_COMPLETED" | "BILL_NOT_CALCULATED";

export interface UnfinishedItem {
  kind: UnfinishedKind;
  visitId: string;
  patientId: string;
  patientName: string;
  since: string | null;
  inConsultationNow: boolean;
}

export interface DoctorUnfinished {
  items: UnfinishedItem[];
}

export interface DiagnosisCount {
  name: string;
  count: number;
}

export interface DoctorClinical {
  period: PeriodInfo;
  topDiagnoses: DiagnosisCount[];
  completedConsultations: number;
  patientsSeen: number;
  newPatients: number;
  returningPatients: number;
}

// ---- Clinic ----

export interface RevenueSplit {
  doctorFees: number;
  medicine: number;
  treatments: number;
}

export interface OwnerMoney {
  period: PeriodInfo;
  revenue: number;
  revenueChange: Comparison;
  split: RevenueSplit;
  discountsGiven: number;
  paidBills: number;
  averageBill: number | null;
  unpaidTotal: number;
  unpaidBills: number;
}

export type Bucket = "HOUR" | "DAY";

export interface SeriesPoint {
  date: string;
  hour: number | null;
  current: number;
  /** Null where the compared period has no matching day. */
  previous: number | null;
}

export interface RevenueSeries {
  period: PeriodInfo;
  bucket: Bucket;
  points: SeriesPoint[];
}

export interface CountPoint {
  date: string;
  hour: number | null;
  count: number;
}

export interface OwnerFlow {
  period: PeriodInfo;
  patientsSeen: number;
  patientsSeenChange: Comparison;
  newPatients: number;
  returningPatients: number;
  waiting: Average;
  waitingChange: Comparison;
  noShows: number;
  bucket: Bucket;
  patientsPerBucket: CountPoint[];
  /** 24 values: check-ins by hour of day. */
  checkInsByHour: number[];
}

export interface DoctorRow {
  doctorId: string | null;
  doctorName: string;
  patientsSeen: number;
  revenue: number;
  doctorFees: number;
  discounts: number;
  consultation: Average;
  waiting: Average;
}

export interface OwnerDoctors {
  period: PeriodInfo;
  rows: DoctorRow[];
  totals: DoctorRow;
}

// ---- Records behind a number ----

export interface BillItem {
  billId: string;
  date: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  total: number;
}

export interface VisitItem {
  queueId: string;
  date: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  waitingMinutes: number | null;
  consultationMinutes: number | null;
}

export interface RecordsPage<T> {
  period: PeriodInfo;
  total: number;
  sum: number | null;
  page: number;
  size: number;
  items: T[];
}

export type DashboardTab = "my-day" | "clinic";
