import apiClient from "../../../services/apiClient";
import { BulkAddResult, ClinicalTerm, TermCategory } from "../types";

// Callers show their own messages (inline errors, quiet suggestion loading), so no global snackbar.
const QUIET = { suppressSnackbar: true };

export const clinicalTermService = {
  list: async (category?: TermCategory): Promise<ClinicalTerm[]> =>
    (await apiClient.get<ClinicalTerm[]>("/clinical-terms", { params: category ? { category } : {}, ...QUIET })).data,

  add: async (category: TermCategory, term: string): Promise<ClinicalTerm> =>
    (await apiClient.post<ClinicalTerm>("/clinical-terms", { category, term }, QUIET)).data,

  addMany: async (category: TermCategory, terms: string[]): Promise<BulkAddResult> =>
    (await apiClient.post<BulkAddResult>("/clinical-terms/bulk", { category, terms }, QUIET)).data,

  update: async (id: string, term: string): Promise<ClinicalTerm> =>
    (await apiClient.put<ClinicalTerm>(`/clinical-terms/${id}`, { term }, QUIET)).data,

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/clinical-terms/${id}`, QUIET);
  },
};
