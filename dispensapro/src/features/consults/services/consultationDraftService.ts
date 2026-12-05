import apiClient from "../../../services/apiClient";
import { ConsultationDraft, ConsultationDraftUpdate } from "../types";

// Draft saves are retried and reported by the autosave hook, so suppress the global error snackbar.
const QUIET = { suppressSnackbar: true };

export const consultationDraftService = {
  get: async (visitId: string): Promise<ConsultationDraft> => {
    const res = await apiClient.get<ConsultationDraft>(`/visits/${visitId}/consultation`);
    return res.data;
  },

  /** Partial save. A 409 response body is the current saved draft (see useConsultationDraft). */
  save: async (visitId: string, update: ConsultationDraftUpdate): Promise<ConsultationDraft> => {
    const res = await apiClient.put<ConsultationDraft>(`/visits/${visitId}/consultation`, update, QUIET);
    return res.data;
  },

  /** Completes the consultation from the saved draft (writes the summary note, applies discounts, closes the visit). */
  complete: async (visitId: string): Promise<ConsultationDraft> => {
    const res = await apiClient.post<ConsultationDraft>(`/visits/${visitId}/consultation/complete`);
    return res.data;
  },
};
