/** "Not yet asked" and "no known allergies" are different on purpose: never infer one from an empty list. */
export type AllergyStatus = "NOT_ASKED" | "NONE_KNOWN" | "HAS_ALLERGIES";

export interface Patient {
  id?: string;           // optional, because backend generates it
  firstName: string;
  lastName: string;
  dob: string;
  age?: string;
  gender: "Male" | "Female" | "Other"| null;
  contact: string;
  address: string;

  /** Defaults to NOT_ASKED. HAS_ALLERGIES needs at least one allergy. */
  allergyStatus?: AllergyStatus;
  /** One allergy per line; only present while the status is HAS_ALLERGIES. */
  allergies?: string | null;

  // The fields below come with a single-patient read (not from list/search results).
  socialSummary?: string | null;
  summariesUpdatedAt?: string | null;
  summariesUpdatedByName?: string | null;
  historySummary?: string | null;
  historySummaryVersion?: number;
  historyEditedByName?: string | null;
  historyEditedAt?: string | null;
  historyEditCount?: number;
  /** Completed visits only. */
  visitsCount?: number;
  lastVisitAt?: string | null;
}

/** Partial update of allergies and summaries: only the properties present are applied. */
export interface PatientSummaryUpdate {
  allergyStatus?: AllergyStatus;
  allergies?: string;
  socialSummary?: string;
  historySummary?: string;
  /** Required whenever historySummary is sent. */
  historySummaryVersion?: number;
}

export interface HistoryEdit {
  id: string;
  editedByName: string | null;
  editedAt: string;
  previousValue: string | null;
  newValue: string | null;
}

export interface HistoryEditsPage {
  items: HistoryEdit[];
  total: number;
  page: number;
  size: number;
}

export interface VisitHistoryPrescriptionLine {
  drug: string;
  dose?: string | null;
  frequency?: string | null;
  days?: number | null;
}

export interface VisitHistoryDetail {
  presentingComplaint?: string | null;
  examinationFindings?: string | null;
  workingDiagnosis?: string | null;
  adviceToPatient?: string | null;
  investigations: { test: string; notes?: string | null }[];
  /** Name and notes only: history never carries fees. */
  treatments: { name: string; notes?: string | null }[];
  outsidePrescription: { drug: string; dose?: string | null; frequency?: string | null; days?: number | null; notes?: string | null }[];
}

export interface VisitHistoryItem {
  visitId: string;
  visitTime: string;
  doctorName: string | null;
  workingDiagnosis: string | null;
  clinicalDetail: VisitHistoryDetail;
  prescription: VisitHistoryPrescriptionLine[];
  notes: string[];
}

export interface VisitHistoryPage {
  items: VisitHistoryItem[];
  total: number;
  page: number;
  size: number;
}
