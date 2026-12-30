/** The two clinical word lists a clinic keeps for suggestions while typing. */
export type TermCategory = "SYMPTOM" | "DISEASE";

export interface ClinicalTerm {
  id: string;
  category: TermCategory;
  term: string;
  createdByName?: string | null;
  createdAt?: string | null;
  updatedByName?: string | null;
  updatedAt?: string | null;
}

export interface BulkAddResult {
  added: ClinicalTerm[];
  skippedCount: number;
  skipped: string[];
}

export const CATEGORY_LABEL: Record<TermCategory, string> = {
  SYMPTOM: "Symptoms",
  DISEASE: "Diseases",
};

/** Permission for the Settings page and quick add. */
export const CLINICAL_TERMS_MANAGE = "CLINICAL_TERMS_MANAGE";
