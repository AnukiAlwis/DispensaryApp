import apiClient from "../../../services/apiClient";
import { HistoryEditsPage, Patient, PatientSummaryUpdate, VisitHistoryPage } from "../types";

// Summary saves are autosaved or handled inline by their cards (including the 409 conflict),
// so the shared client must not also pop a global error snackbar for them.
const QUIET = { suppressSnackbar: true };

export const patientService = {
  getAll: async (search: string = ""): Promise<Patient[]> => {
    const res = await apiClient.get(`/patients`, {
      params: { search },
    });
    return res.data;
  },

  /** A single patient read also carries the summaries, edit information and visit statistics. */
  getById: async (id: string): Promise<Patient> => {
    const res = await apiClient.get(`/patients/${id}`);
    return res.data;
  },

  create: async (data: Omit<Patient, "id">): Promise<Patient> => {
    const res = await apiClient.post("/patients", data);
    return res.data;
  },

  update: async (id: string, data: Partial<Patient>): Promise<Patient> => {
    const res = await apiClient.put(`/patients/${id}`, data);
    return res.data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/patients/${id}`);
  },

  /**
   * Partial update of allergies / Social Summary / History Summary. Returns the updated patient.
   * A stale History Summary version is a 409 whose body (error.response.data) is the current patient.
   */
  updateSummaries: async (id: string, data: PatientSummaryUpdate): Promise<Patient> => {
    const res = await apiClient.patch<Patient>(`/patients/${id}/summaries`, data, QUIET);
    return res.data;
  },

  /** The History Summary edit log, newest first. */
  getHistoryEdits: async (id: string, page = 0, size = 20): Promise<HistoryEditsPage> => {
    const res = await apiClient.get<HistoryEditsPage>(`/patients/${id}/history-summary/edits`, { params: { page, size } });
    return res.data;
  },

  /** Completed visits, newest first, with their clinical detail. */
  getVisitHistory: async (id: string, page = 0, size = 20): Promise<VisitHistoryPage> => {
    const res = await apiClient.get<VisitHistoryPage>(`/patients/${id}/visit-history`, { params: { page, size } });
    return res.data;
  },
};
