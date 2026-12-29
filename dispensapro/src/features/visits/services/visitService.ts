import apiClient from "../../../services/apiClient";
import { Visit, VisitBookingResponse, VisitRequestDto } from "../types";

export const visitService = {
  /**
   * Get all visits for a specific patient
   * @param patientId The visit details of the mentioned patientId is requested.
   * @returns A promise resolving to the created Visit.
   */
  getAllByPatientId: async (patientId: string): Promise<Visit[]> => {
    const res = await apiClient.get(`/visits`, {
      params: { patientId },
    });
    return res.data;
  },

  /**
   * Books a patient: the backend creates the visit and its queue entry together, linked.
   * @returns The new visit id, queue entry id and queue number.
   */
  create: async (data: VisitRequestDto): Promise<VisitBookingResponse> => {
    const res = await apiClient.post("/visits", data);
    return res.data;
  },

  createNote: async (visitId: string, data: { note: string }): Promise<any> => {
    const res = await apiClient.post(`/visits/${visitId}/notes`, data);
    return res.data;
  },
};