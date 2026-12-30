/**
 * Identifiers of the consultation in progress. Clinical content (notes, discounts, ...) is
 * NOT kept here: it lives in the server-side consultation draft and is restored from the database.
 */
export interface ConsultationSessionState {
  status: "idle" | "active";
  queueId: string | null;
  patientId: string | null;
  visitId: string | null;
  prescriptionId: string | null;
  billId: string | null;
}

export const loadPersistedSession = (): ConsultationSessionState | undefined => {
  try {
    const stored = sessionStorage.getItem("consultationSession");
    if (!stored) {
      return undefined;
    }
    const parsed = JSON.parse(stored);
    // Keep only identifiers; older versions also stored notes, discounts and a start time.
    return {
      status: parsed.status === "active" ? "active" : "idle",
      queueId: parsed.queueId ?? null,
      patientId: parsed.patientId ?? null,
      visitId: parsed.visitId ?? null,
      prescriptionId: parsed.prescriptionId ?? null,
      billId: parsed.billId ?? null,
    };
  } catch (error) {
    return undefined;
  }
};

export const savePersistedSession = (state: ConsultationSessionState): void => {
  try {
    sessionStorage.setItem("consultationSession", JSON.stringify(state));
  } catch (error) {
    // Ignore quota errors
  }
};
