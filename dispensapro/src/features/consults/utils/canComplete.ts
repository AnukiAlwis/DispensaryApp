import { DraftSaveStatus } from "../hooks/useConsultationDraft";

export interface CompleteState {
  /** The draft has been loaded from the server. */
  loaded: boolean;
  /** A completion/initiation cascade is already running. */
  running: boolean;
  saveStatus: DraftSaveStatus;
  /** The bill has been calculated for the current prescription. */
  billCalculated: boolean;
  /** The prescription changed after the bill was calculated. */
  billStale: boolean;
  hasPrescriptionItems: boolean;
}

/**
 * Why "Complete consultation" is blocked, or null when completion is allowed.
 * The single source of truth for both the disabled state and the helper text.
 *
 * With no prescription items there is nothing to confirm, so the bill (doctor fee only) does not
 * need an explicit calculation step.
 */
export const getCompleteBlockReason = (s: CompleteState): string | null => {
  if (!s.loaded) return "Loading the consultation…";
  if (s.running) return "Completing the consultation…";
  if (s.saveStatus === "error") return "Your last save failed. Retry saving before completing.";
  if (s.saveStatus === "saving" || s.saveStatus === "dirty") return "Saving your changes…";
  // A stale bill only blocks when there is a prescription to recalculate; with every item removed
  // there is nothing left to calculate (the Calculate button is disabled), so it must not deadlock.
  if (s.billStale && s.hasPrescriptionItems) return "The prescription changed. Recalculate the bill to complete this consultation.";
  if (!s.billCalculated && s.hasPrescriptionItems) return "Calculate the bill to complete this consultation.";
  return null;
};

export const canComplete = (s: CompleteState): boolean => getCompleteBlockReason(s) === null;
