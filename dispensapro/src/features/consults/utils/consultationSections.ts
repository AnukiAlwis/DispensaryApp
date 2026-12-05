/**
 * Print model for a consultation and the rules for which sections are printed.
 *
 * This is deliberately a plain data shape with NO monetary fields: billing amounts and treatment
 * fees must never appear on the consultation printout, so they cannot be passed in at all.
 */

export interface PrintDrug {
  drug: string;
  dose?: string | null;
  frequency?: string | null;
  days?: number | null;
  notes?: string | null;
}

export interface PrintNamedItem {
  name: string;
  notes?: string | null;
}

export interface ConsultationPrintData {
  clinicName?: string | null;
  patient: { name: string; age?: string | null; phone?: string | null };
  visitTime?: string | null;
  diagnosis: {
    clinicalNotes?: string | null;
    presentingComplaint?: string | null;
    examinationFindings?: string | null;
    workingDiagnosis?: string | null;
  };
  investigations: PrintNamedItem[];
  treatments: PrintNamedItem[];
  adviceToPatient?: string | null;
  prescription: PrintDrug[];
  outsidePrescription: PrintDrug[];
}

export type PrintSectionKey =
  | "diagnosis"
  | "investigations"
  | "treatments"
  | "prescription"
  | "outside";

export interface PrintSection {
  key: PrintSectionKey;
  title: string;
  /** Printed on its own page so it can be handed to the patient separately. */
  startsNewPage: boolean;
}

/** True when the text has any non-whitespace character. */
export const hasText = (value?: string | null): boolean =>
  typeof value === "string" && value.trim().length > 0;

export const hasDiagnosisContent = (d: ConsultationPrintData["diagnosis"]): boolean =>
  hasText(d.clinicalNotes) ||
  hasText(d.presentingComplaint) ||
  hasText(d.examinationFindings) ||
  hasText(d.workingDiagnosis);

export const hasInvestigationsContent = (items: PrintNamedItem[]): boolean =>
  items.some((i) => hasText(i.name));

export const hasTreatmentsContent = (items: PrintNamedItem[], advice?: string | null): boolean =>
  items.some((i) => hasText(i.name)) || hasText(advice);

export const hasDrugsContent = (items: PrintDrug[]): boolean => items.some((i) => hasText(i.drug));

/** The sections to print, in order, omitting every section the doctor left empty. */
export const getPrintSections = (data: ConsultationPrintData): PrintSection[] => {
  const sections: PrintSection[] = [];

  if (hasDiagnosisContent(data.diagnosis)) {
    sections.push({ key: "diagnosis", title: "Preliminary Diagnosis", startsNewPage: false });
  }
  if (hasInvestigationsContent(data.investigations)) {
    sections.push({ key: "investigations", title: "Investigations", startsNewPage: false });
  }
  if (hasTreatmentsContent(data.treatments, data.adviceToPatient)) {
    sections.push({ key: "treatments", title: "Treatments", startsNewPage: false });
  }
  if (hasDrugsContent(data.prescription)) {
    sections.push({ key: "prescription", title: "Prescription", startsNewPage: false });
  }
  if (hasDrugsContent(data.outsidePrescription)) {
    sections.push({ key: "outside", title: "Outside Prescription", startsNewPage: true });
  }

  return sections;
};
