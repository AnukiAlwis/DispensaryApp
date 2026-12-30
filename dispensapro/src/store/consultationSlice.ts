import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { loadPersistedSession, ConsultationSessionState } from "./sessionStoragePersist";

const defaultConsultationSessionState: ConsultationSessionState = {
  status: "idle",
  queueId: null,
  patientId: null,
  visitId: null,
  prescriptionId: null,
  billId: null,
};

const consultationSlice = createSlice({
  name: "consultationSession",
  initialState: loadPersistedSession() ?? defaultConsultationSessionState,
  reducers: {
    startSession: (
      state,
      action: PayloadAction<{
        queueId: string;
        patientId: string;
        visitId: string;
        prescriptionId: string;
        billId: string;
      }>
    ) => {
      state.status = "active";
      state.queueId = action.payload.queueId;
      state.patientId = action.payload.patientId;
      state.visitId = action.payload.visitId;
      state.prescriptionId = action.payload.prescriptionId;
      state.billId = action.payload.billId;
    },
    clearSession: () => {
      return defaultConsultationSessionState;
    },
  },
});

export const { startSession, clearSession } = consultationSlice.actions;

export default consultationSlice.reducer;
