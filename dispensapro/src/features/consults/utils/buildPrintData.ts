import dayjs from "dayjs";
import { Patient } from "../../patients/types";
import { PrescriptionItem } from "../types";
import { ConsultationPrintData } from "./consultationSections";

interface DraftTexts {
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
  prescriptionItems: PrescriptionItem[];
}

const patientAge = (patient: Patient): string | null => {
  if (patient.age) return patient.age;
  if (!patient.dob) return null;
  const years = dayjs().diff(dayjs(patient.dob), "year");
  return Number.isFinite(years) && years >= 0 ? `${years} yrs` : null;
};

/**
 * Maps the consultation to the print model. Only clinical content is passed on: no bill, discount
 * or fee data is read here, so none of it can reach the printout.
 *
 * The investigation, treatment and outside-prescription sections are empty until those tabs exist
 * (consultation-clinical-tabs); they are part of the model so printing needs no change then.
 */
export const buildConsultationPrintData = ({
  clinicName,
  patient,
  visitTime,
  draft,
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
  investigations: [],
  treatments: [],
  adviceToPatient: draft.adviceToPatient,
  prescription: prescriptionItems.map((item) => ({
    drug: [item.medicineName ?? item.medicine?.name, item.medicineStrength].filter(Boolean).join(" "),
    dose: item.dosage,
    frequency: item.frequency,
    days: item.durationDays,
  })),
  outsidePrescription: [],
});
