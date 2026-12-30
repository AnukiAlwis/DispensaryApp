import { DraftSaveStatus } from "../hooks/useConsultationDraft";

export interface CompleteState {
  /** The draft has been loaded from the server. */
  loaded: boolean;
  /** A completion/initiation cascade is already running. */
  running: boolean;
  saveStatus: DraftSaveStatus;
  /** The server reports the bill as calculated (calculatedAt is set). */
  billCalculated: boolean;
  /** The server reports the prescription or a priced treatment changed after the calculation. */
  billStale: boolean;
}

/**
 * Why "Complete consultation" is blocked, or null when completion is allowed.
 * The single source of truth for both the disabled state and the helper text.
 *
 * The bill must always be calculated and current, even for a consultation with no prescription
 * items (the bill then holds the doctor fee only). The server enforces the same rule when completing.
 */
export const getCompleteBlockReason = (s: CompleteState): string | null => {
  if (!s.loaded) return "Loading the consultation…";
  if (s.running) return "Completing the consultation…";
  if (s.saveStatus === "error") return "Your last save failed. Retry saving before completing.";
  if (s.saveStatus === "saving" || s.saveStatus === "dirty") return "Saving your changes…";
  if (s.billStale) return "The prescription or treatments changed. Recalculate the bill to complete this consultation.";
  if (!s.billCalculated) return "Calculate the bill to complete this consultation.";
  return null;
};

export const canComplete = (s: CompleteState): boolean => getCompleteBlockReason(s) === null;
