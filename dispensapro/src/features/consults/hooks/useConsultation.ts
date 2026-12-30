import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queueService } from "../../Queues/services/QueueService";
import { visitService } from "../../visits/services/visitService";
import { prescriptionService } from "../services/prescriptionService";
import { billingService } from "../services/billingService";
import { consultationDraftService } from "../services/consultationDraftService";
import { InitiationCascadeResult, FinalizationCascadeResult } from "../types";

export const FINALIZATION_STEPS = 3;
export const INITIATION_STEPS = 2;

interface UseConsultationResult {
  isInitiating: boolean;
  isFinalizing: boolean;
  cascadeStep: number;
  error: string | null;
  initiateConsultation: (
    queueId: string,
    patientId: string
  ) => Promise<InitiationCascadeResult | null>;
  /**
   * Completes the consultation from the SAVED draft. The caller must flush the draft first
   * (see useConsultationDraft.flush); notes and discounts are no longer passed from the client.
   */
  finalizeConsultation: (
    queueId: string,
    visitId: string,
    prescriptionId: string,
    billId: string
  ) => Promise<FinalizationCascadeResult | null>;
  retryInitiation: () => Promise<void>;
  retryFinalization: () => Promise<void>;
}

export const useConsultation = (): UseConsultationResult => {
  const [isInitiating, setIsInitiating] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [cascadeStep, setCascadeStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const [lastInitiationParams, setLastInitiationParams] = useState<{
    queueId: string;
    patientId: string;
  } | null>(null);

  const [lastFinalizationParams, setLastFinalizationParams] = useState<{
    queueId: string;
    visitId: string;
    prescriptionId: string;
    billId: string;
  } | null>(null);

  const startMutation = useMutation({
    mutationFn: (queueId: string) => queueService.start(queueId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["summary", "today"] });
    }
  });

  const initiateConsultation = async (
    queueId: string,
    patientId: string
  ): Promise<InitiationCascadeResult | null> => {
    setIsInitiating(true);
    setError(null);
    setLastInitiationParams({ queueId, patientId });

    const steps = [
      "Starting consultation",
      "Loading patient history",
    ];

    try {
      // One backend call starts the queue entry and gets or creates the prescription and bill of
      // this queue entry's own visit. It is safe to repeat, so Retry simply calls it again.
      setCascadeStep(1);
      const queue = await startMutation.mutateAsync(queueId);
      if (!queue.visitId || !queue.prescriptionId || !queue.billId) {
        throw new Error("This queue entry has no visit");
      }

      setCascadeStep(2);
      const [visits, prescription, bill] = await Promise.all([
        visitService.getAllByPatientId(patientId),
        prescriptionService.getById(queue.prescriptionId),
        billingService.getById(queue.billId),
      ]);

      setCascadeStep(0);
      setIsInitiating(false);
      return { queue, visits, prescription, bill };
    } catch (err: any) {
      const errorMessage = `Failed at step ${cascadeStep}: ${
        steps[cascadeStep - 1]
      }. ${err.response?.data?.error || err.message || "Unknown error"}`;
      setError(errorMessage);
      setIsInitiating(false);
      return null;
    }
  };

  const finalizeConsultation = async (
    queueId: string,
    visitId: string,
    prescriptionId: string,
    billId: string
  ): Promise<FinalizationCascadeResult | null> => {
    setIsFinalizing(true);
    setError(null);
    setLastFinalizationParams({ queueId, visitId, prescriptionId, billId });

    const steps = [
      "Saving consultation record",
      "Calculating bill",
      "Locking prescription",
    ];

    try {
      setCascadeStep(1);
      // Completing also closes the visit and marks its queue entry served, in one backend step.
      // On a retry the record may already be completed; completing twice is rejected by the server.
      const draft = await consultationDraftService.get(visitId);
      if (draft.status !== "COMPLETED") {
        await consultationDraftService.complete(visitId);
      }

      setCascadeStep(2);
      await billingService.calculate(billId);

      setCascadeStep(3);
      await prescriptionService.updateStatus(prescriptionId, "ISSUED");
      queryClient.invalidateQueries({ queryKey: ["summary", "today"] });

      setCascadeStep(0);
      setIsFinalizing(false);
      return { success: true, queueId };
    } catch (err: any) {
      const errorMessage = `Failed at step ${cascadeStep}: ${
        steps[cascadeStep - 1]
      }. ${err.response?.data?.error || err.message || "Unknown error"}`;
      setError(errorMessage);
      setIsFinalizing(false);
      return null;
    }
  };

  const retryInitiation = async (): Promise<void> => {
    if (lastInitiationParams) {
      await initiateConsultation(
        lastInitiationParams.queueId,
        lastInitiationParams.patientId
      );
    }
  };

  const retryFinalization = async (): Promise<void> => {
    if (lastFinalizationParams) {
      await finalizeConsultation(
        lastFinalizationParams.queueId,
        lastFinalizationParams.visitId,
        lastFinalizationParams.prescriptionId,
        lastFinalizationParams.billId
      );
    }
  };

  return {
    isInitiating,
    isFinalizing,
    cascadeStep,
    error,
    initiateConsultation,
    finalizeConsultation,
    retryInitiation,
    retryFinalization,
  };
};
