import { Queue } from "../Queues/types";
import { Visit } from "../visits/types";
import { Medicine } from "../pharmacy/types";

export interface PrescriptionItem {
  id?: string;
  prescriptionId: string;
  medicineId: string;
  medicine?: Medicine;
  medicineName?: string;
  medicineStrength?: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions: string;
  qtyPrescribed: number;
  /** Sell price per unit of the medicine; amount = qtyPrescribed x unitPrice. */
  unitPrice?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PrescriptionItemFormValues {
  medicineId: string;
  medicine?: Medicine;
  dosage: string;
  frequency: string;
  duration: number;
  instructions: string;
  quantity: number;
}

export interface Prescription {
  id: string;
  visitId: string;
  patientId: string;
  status: "ACTIVE" | "ISSUED" | "DISPENSED" | "CANCELLED";
  items?: PrescriptionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionRequestDto {
  visitId: string;
  patientId: string;
}

export interface PrescriptionItemRequestDto {
  medicineId: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  instructions: string;
  qtyPrescribed: number;
}

export interface BillLineItem {
  medicineId: string;
  medicineName: string;
  strength: string;
  dose: string;
  frequency: string;
  qty: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Bill {
  id: string;
  visitId: string;
  patientId: string;
  doctorFee: number;
  doctorDiscountPct: number | null;
  doctorFeeFinal: number;
  medicineTotal: number;
  pharmacyDiscountPct: number | null;
  medicineTotalFinal: number;
  treatmentTotal?: number | null;
  treatmentDiscountPct?: number | null;
  treatmentTotalFinal?: number | null;
  /** When the bill was last calculated; null = never calculated. */
  calculatedAt?: string | null;
  /** The prescription or a priced treatment changed after the bill was calculated. */
  isStale?: boolean;
  grandTotal: number;
  status: "DUE" | "PAID" | "VOID";
  createdAt: string;
  updatedAt: string;
  lineItems: BillLineItem[];
}

export interface BillRequestDto {
  visitId: string;
  patientId: string;
}

export interface BillCalculateResponseDto {
  id: string;
  doctorFee: number;
  medicineTotal: number;
  grandTotal: number;
  totalAmount?: number;
}

export interface BillDiscountsRequestDto {
  doctorDiscountPct: number;
  pharmacyDiscountPct: number;
}

export interface ConsultationState {
  status: "idle" | "initiating" | "active" | "finalizing" | "completed";
  currentQueue?: Queue;
  currentVisit?: Visit;
  currentPrescription?: Prescription;
  currentBill?: Bill;
  prescriptionItems: PrescriptionItem[];
  visitHistory: Visit[];
  clinicalNotes: string;
  error?: string;
  cascadeStep?: number;
}

export interface InitiationCascadeResult {
  queue: Queue;
  visits: Visit[];
  prescription: Prescription;
  bill: Bill;
}

export interface FinalizationCascadeResult {
  success: boolean;
  queueId: string;
}

export type ConsultationDraftStatus = "ACTIVE" | "COMPLETED" | "ABANDONED";

export interface ConsultationDraft {
  visitId: string;
  /** Legacy single notes box. Still returned for old drafts but no longer edited. */
  clinicalNotes?: string | null;
  presentingComplaint: string | null;
  examinationFindings: string | null;
  workingDiagnosis: string | null;
  adviceToPatient: string | null;
  doctorDiscountPct: number | null;
  pharmacyDiscountPct: number | null;
  treatmentDiscountPct: number | null;
  status: ConsultationDraftStatus;
  version: number;
  updatedAt: string | null;
}

export type ConsultationDraftField =
  | "presentingComplaint"
  | "examinationFindings"
  | "workingDiagnosis"
  | "adviceToPatient"
  | "doctorDiscountPct"
  | "pharmacyDiscountPct"
  | "treatmentDiscountPct";

/** Partial update payload: only changed fields, plus the last known version. */
export type ConsultationDraftUpdate = Partial<
  Pick<ConsultationDraft, ConsultationDraftField>
> & { version: number };

export interface InvestigationItem {
  test: string;
  notes: string;
}

export interface TreatmentItem {
  name: string;
  notes: string;
  /** Optional fee as typed ("" = no charge). Never printed. */
  fee: string;
}

export interface OutsidePrescriptionItem {
  drug: string;
  dose: string;
  frequency: string;
  /** Days as typed ("" = not set). */
  days: string;
  notes: string;
}

export type ListSectionKey = "investigations" | "treatments" | "outsidePrescription";

export interface DraftLists {
  investigations: InvestigationItem[];
  treatments: TreatmentItem[];
  outsidePrescription: OutsidePrescriptionItem[];
}

/** A saved list plus the draft's new version (list saves advance the same version as text saves). */
export interface SectionListResult<T> {
  version: number;
  items: T[];
}
