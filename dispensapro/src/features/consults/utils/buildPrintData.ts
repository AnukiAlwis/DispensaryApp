import dayjs from "dayjs";
import { Patient } from "../../patients/types";
import { DraftLists, PrescriptionItem } from "../types";
import { ConsultationPrintData } from "./consultationSections";

interface DraftTexts {
  /** Legacy single notes box: only present on drafts saved before the structured fields existed. */
  clinicalNotes?: string | null;
  presentingComplaint?: string | null;
  examinationFindings?: string | null;
  workingDiagnosis?: string | null;
  adviceToPatient?: string | null;
}

interface BuildPrintDataInput {
  clinicName?: string | null;
  patient: Patient;
  visitTime?: string | null;
  draft: DraftTexts;
  lists: DraftLists;
  prescriptionItems: PrescriptionItem[];
}

const patientAge = (patient: Patient): string | null => {
  if (patient.age) return patient.age;
  if (!patient.dob) return null;
  const years = dayjs().diff(dayjs(patient.dob), "year");
  return Number.isFinite(years) && years >= 0 ? `${years} yrs` : null;
};

const toDays = (days: string): number | null => {
  const n = Number(days);
  return days.trim() !== "" && Number.isFinite(n) ? n : null;
};

/**
 * Maps the consultation to the print model. Only clinical content is passed on: no bill, discount
 * or fee data is read here, so none of it can reach the printout. In particular a treatment is
 * mapped to its name and notes only, never its fee.
 */
export const buildConsultationPrintData = ({
  clinicName,
  patient,
  visitTime,
  draft,
  lists,
  prescriptionItems,
}: BuildPrintDataInput): ConsultationPrintData => ({
  clinicName,
  patient: {
    name: `${patient.firstName ?? ""} ${patient.lastName ?? ""}`.trim(),
    age: patientAge(patient),
    phone: patient.contact || null,
  },
  visitTime: visitTime ? dayjs(visitTime).format("YYYY-MM-DD HH:mm") : null,
  diagnosis: {
    clinicalNotes: draft.clinicalNotes,
    presentingComplaint: draft.presentingComplaint,
    examinationFindings: draft.examinationFindings,
    workingDiagnosis: draft.workingDiagnosis,
  },
  investigations: lists.investigations.map((i) => ({ name: i.test, notes: i.notes })),
  // fee is intentionally NOT copied
  treatments: lists.treatments.map((t) => ({ name: t.name, notes: t.notes })),
  adviceToPatient: draft.adviceToPatient,
  prescription: prescriptionItems.map((item) => ({
    drug: [item.medicineName ?? item.medicine?.name, item.medicineStrength].filter(Boolean).join(" "),
    dose: item.dosage,
    frequency: item.frequency,
    days: item.durationDays,
  })),
  outsidePrescription: lists.outsidePrescription.map((o) => ({
    drug: o.drug,
    dose: o.dose,
    frequency: o.frequency,
    days: toDays(o.days),
    notes: o.notes,
  })),
});
