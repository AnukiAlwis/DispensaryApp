import { useState, useEffect, useCallback, useRef } from "react";
import { Box, Button, Typography, Backdrop, CircularProgress } from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { useSelector, useDispatch } from "react-redux";
import { RootState } from "../../../store";
import { startSession, clearSession } from "../../../store/consultationSlice";
import { getUserIdFromToken } from "../../../utils/auth";
import { queueService } from "../../Queues/services/QueueService";
import { patientService } from "../../patients/services/patientService";
import { visitService } from "../../visits/services/visitService";
import { prescriptionService, normalizePrescriptionStatus } from "../services/prescriptionService";
import { billingService } from "../services/billingService";
import { Queue } from "../../Queues/types";
import { Patient } from "../../patients/types";
import SectionCard from "../../../components/SectionCard";
import PageHeader from "../../../components/PageHeader";
import { Prescription, Bill, PrescriptionItem } from "../types";
import { Visit } from "../../visits/types";
import { useConsultation, FINALIZATION_STEPS, INITIATION_STEPS } from "../hooks/useConsultation";
import { useConsultationDraft } from "../hooks/useConsultationDraft";
import { useBilling } from "../hooks/useBilling";
import { useHasPermission } from "../../../hooks/usePermissions";
import IdleQueueCard from "../components/IdleQueueCard";
import ActivePatientHeader from "../components/ActivePatientHeader";
import PastVisitsAccordion from "../components/PastVisitsAccordion";
import ClinicalNotesSection from "../components/ClinicalNotesSection";
import PrescriptionBuilder from "../components/PrescriptionBuilder";
import BillingSection from "../components/BillingSection";
import CompletionModal from "../components/CompletionModal";
import DraftStatusIndicator from "../components/DraftStatusIndicator";

export default function ConsultsPage() {
  const dispatch = useDispatch();
  const session = useSelector((state: RootState) => state.consultationSession);
  const user = useSelector((state: RootState) => state.user.userDetails);
  const doctorId = user?.id || getUserIdFromToken() || "";

  const canCreateConsult = useHasPermission("CONSULT_CREATE");
  const canEditConsult = useHasPermission("CONSULT_EDIT");
  const canAddDiscounts = useHasPermission("DISCOUNTS_ADD");

  const [status, setStatus] = useState<"idle" | "active" | "completed">("idle");
  const [queues, setQueues] = useState<Queue[]>([]);
  const [isQueueLoading, setIsQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [currentQueue, setCurrentQueue] = useState<Queue | null>(null);
  const [currentPatient, setCurrentPatient] = useState<Patient | null>(null);
  const [visitHistory, setVisitHistory] = useState<Visit[]>([]);
  const [currentPrescription, setCurrentPrescription] = useState<Prescription | null>(null);
  const [currentBill, setCurrentBill] = useState<Bill | null>(null);
  const [clinicalNotesError, setClinicalNotesError] = useState<string | null>(null);
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([]);
  const [billingResetKey, setBillingResetKey] = useState(0);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);

  const isResumingRef = useRef(false);
  const lastFetchedIdRef = useRef<string | null>(null);

  const {
    isInitiating,
    isFinalizing,
    cascadeStep,
    error,
    initiateConsultation,
    finalizeConsultation,
    // resumeConsultation disabled: no session recovery needed.
  } = useConsultation();

  const {
    doctorFee,
    medicineTotal,
    calculate,
  } = useBilling();

  // Server-backed draft (notes, discounts): autosaved and restored from the database.
  const draft = useConsultationDraft(currentPrescription?.visitId ?? null);

  const fetchPatient = useCallback(async (patientId: string) => {
    try {
      const patient = await patientService.getById(patientId);
      setCurrentPatient(patient);
    } catch (err: any) {
      console.error("Failed to fetch patient:", err);
      setCurrentPatient({
        id: patientId,
        firstName: currentQueue?.patientName || "Patient",
        lastName: "",
        dob: "",
        gender: null,
        contact: "",
        address: "",
      } as Patient);
    }
  }, [currentQueue?.patientName]);

  const fetchQueues = useCallback(async () => {
    if (!doctorId || isQueueLoading) return;
    setIsQueueLoading(true);
    setQueueError(null);
    try {
      const data = await queueService.getAll(doctorId);
      setQueues(data || []);
      lastFetchedIdRef.current = doctorId;
      return data;
    } catch (err: any) {
      setQueueError(err.message || "Failed to fetch queue");
    } finally {
      setIsQueueLoading(false);
    }
  }, [doctorId, isQueueLoading]);

  const resumeFromSession = async () => {
    if (isResumingRef.current) return;
    isResumingRef.current = true;

    if (!session.queueId) {
      await resumeFromBackendQueue();
      isResumingRef.current = false;
      return;
    }

    // No time limit: an IN_PROGRESS consultation stays resumable until completed or cancelled.
    // Everything (draft, prescription, bill) is loaded from the backend, session only holds ids.
    setIsResuming(true);
    setResumeError(null);
    try {
      const queue = await queueService.getById(session.queueId);
      if (queue.status !== "IN_PROGRESS") {
        dispatch(clearSession());
        await resumeFromBackendQueue();
        return;
      }

      const [patient, visits, prescription, items, bill] = await Promise.all([
        patientService.getById(session.patientId!),
        visitService.getAllByPatientId(session.patientId!),
        prescriptionService.getById(session.prescriptionId!),
        prescriptionService.getItems(session.prescriptionId!),
        billingService.getById(session.billId!),
      ]);

      prescription.status = normalizePrescriptionStatus(prescription.status);

      setCurrentQueue(queue);
      setCurrentPatient(patient);
      setVisitHistory(visits);
      setCurrentPrescription(prescription);
      setPrescriptionItems(items);
      setCurrentBill(bill);
      setStatus("active");
    } catch (err: any) {
      console.error("Resume from session failed:", err);
      // If queue not found (404), clear session and try backend recovery
      if (err.response?.status === 404 || err.message?.includes('not found')) {
        dispatch(clearSession());
        await resumeFromBackendQueue();
      } else {
        setResumeError("Failed to resume consultation. Please try again.");
      }
    } finally {
      setIsResuming(false);
      isResumingRef.current = false;
    }
  };

  const resumeFromBackendQueue = async () => {
    setIsResuming(true);
    setResumeError(null);
    try {
      const data = await fetchQueues();
      const inProgressQueue = data?.find((q) => q.status === "IN_PROGRESS");
      
      if (!inProgressQueue) {
        setIsResuming(false);
        return;
      }

      const visits = await visitService.getAllByPatientId(inProgressQueue.patientId);
      if (!visits || visits.length === 0) {
        console.error("No visits found for patient during resume");
        setIsResuming(false);
        return;
      }

      const latestVisit = visits[0];
      const prescription = await prescriptionService.getByVisitId(latestVisit.id);
      const bill = await billingService.getByPrescriptionId(prescription.id);
      const items = await prescriptionService.getItems(prescription.id);
      const patient = await patientService.getById(inProgressQueue.patientId);

      prescription.status = normalizePrescriptionStatus(prescription.status);

      setCurrentQueue(inProgressQueue);
      setCurrentPatient(patient);
      setVisitHistory(visits);
      setCurrentPrescription(prescription);
      setPrescriptionItems(items);
      setCurrentBill(bill);
      setStatus("active");

      dispatch(startSession({
        queueId: inProgressQueue.id,
        patientId: inProgressQueue.patientId,
        visitId: latestVisit.id,
        prescriptionId: prescription.id,
        billId: bill.id,
      }));
    } catch (err: any) {
      console.error("Resume from backend queue failed:", err);
      setResumeError("Failed to resume consultation. Please try again.");
    } finally {
      setIsResuming(false);
    }
  };

  useEffect(() => {
    if (status === "idle" && doctorId && !isResumingRef.current) {
      resumeFromSession();
    }
  }, [status, doctorId, session.queueId]); // Re-fetch if status becomes idle, doctorId changes, or session is cleared/updated

  const loadConsultationData = async (
    queue: Queue,
    visits: Visit[],
    prescription: Prescription,
    bill: Bill
  ) => {
    setCurrentQueue(queue);
    setVisitHistory(visits);
    setCurrentPrescription(prescription);
    setCurrentBill(bill);
    await fetchPatient(queue.patientId);
    setStatus("active");
  };

  const handleStartConsultation = async (queue: Queue) => {
    const result = await initiateConsultation(queue.id, queue.patientId);
    if (result) {
      await loadConsultationData(result.queue, result.visits, result.prescription, result.bill);
      dispatch(startSession({
        queueId: result.queue.id,
        patientId: result.queue.patientId,
        visitId: result.prescription.visitId,
        prescriptionId: result.prescription.id,
        billId: result.bill.id,
      }));
    }
  };

  const handleItemAdded = (item: PrescriptionItem) => {
    setPrescriptionItems((prev) => [...prev, item]);
    setBillingResetKey((prev) => prev + 1);
  };

  const handlePrescriptionChanged = () => {
    setBillingResetKey((prev) => prev + 1);
  };

  const handleCalculate = async () => {
    if (!currentBill) return null;
    return await calculate(currentBill.id);
  };

  const handleComplete = async () => {
    if (!currentQueue || !currentPrescription || !currentBill) return;

    if (!draft.values.clinicalNotes.trim()) {
      setClinicalNotesError("Clinical notes are required before completing the consultation.");
      document.getElementById("clinical-notes")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // Completion reads the SAVED draft, so save any pending edits first and stop if that fails.
    const saved = await draft.flush();
    if (!saved) {
      setClinicalNotesError("Your latest changes could not be saved. Retry saving before completing.");
      return;
    }

    const result = await finalizeConsultation(
      currentQueue.id,
      currentPrescription.visitId,
      currentPrescription.id,
      currentBill.id
    );

    if (result?.success) {
      dispatch(clearSession());
      setShowCompletionModal(true);
    }
  };

  const handleCloseCompletion = () => {
    setShowCompletionModal(false);
    setStatus("idle");
    setCurrentQueue(null);
    setCurrentPatient(null);
    setVisitHistory([]);
    setCurrentPrescription(null);
    setCurrentBill(null);
    dispatch(clearSession());
    setClinicalNotesError(null);
    setPrescriptionItems([]);
    setBillingResetKey((prev) => prev + 1);
  };

  const getLastVisitDate = () => {
    if (visitHistory.length > 1) {
      const previousVisit = visitHistory[1];
      return previousVisit.visitTime || previousVisit.createdAt;
    }
    return null;
  };

  const isCascadeRunning = isInitiating || isFinalizing;

  return (
    <Box sx={{ p: 2 }}>
      <PageHeader
        title="Doctor Consultation Workspace"
        subtitle="Review the patient queue, manage prescriptions, and complete consultations."
      />

      {status === "idle" && (
        <IdleQueueCard
          doctorId={doctorId}
          queues={queues}
          loading={isQueueLoading}
          error={queueError}
          onRefresh={fetchQueues}
          onStartConsultation={canCreateConsult ? handleStartConsultation : undefined}
          // onResumeConsultation={handleResumeConsultation} // Disabled: no resume flow.
        />
      )}

      {status === "active" && currentQueue && currentPatient && (
        <>
          <Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 2, minHeight: 28, mb: 1 }}>
            {draft.notice && (
              <Typography variant="body2" color="warning.main" onClick={draft.clearNotice} sx={{ cursor: "pointer" }}>
                {draft.notice}
              </Typography>
            )}
            <DraftStatusIndicator
              status={draft.status}
              lastSavedAt={draft.lastSavedAt}
              onRetry={() => void draft.flush()}
            />
          </Box>
          <ActivePatientHeader
            queue={currentQueue}
            patient={currentPatient}
            bookingDateTime={currentQueue.createdAt}
          />

          <SectionCard title="Past Visits" noPadding>
            <PastVisitsAccordion visits={visitHistory} />
          </SectionCard>

          <SectionCard title="Clinical Notes">
            <ClinicalNotesSection
              id="clinical-notes"
              value={draft.values.clinicalNotes}
              onChange={(value) => {
                draft.setField("clinicalNotes", value);
                if (value.trim()) setClinicalNotesError(null);
              }}
              disabled={isCascadeRunning}
              error={clinicalNotesError || undefined}
            />
          </SectionCard>

          {currentPrescription && (
            <SectionCard title="Prescription Builder">
              <PrescriptionBuilder
                prescriptionId={currentPrescription.id}
                committedItems={prescriptionItems}
                disabled={isCascadeRunning}
                onItemAdded={handleItemAdded}
                onPrescriptionChanged={handlePrescriptionChanged}
              />
            </SectionCard>
          )}

          {currentBill && (
            <SectionCard title="Billing & Discounts">
              <BillingSection
                key={billingResetKey}
                billId={currentBill.id}
                hasPrescriptionItems={prescriptionItems.length > 0}
                disabled={isCascadeRunning}
                onCalculate={handleCalculate}
                doctorDiscountPct={draft.values.doctorDiscountPct}
                pharmacyDiscountPct={draft.values.pharmacyDiscountPct}
                onDiscountsChange={
                  canAddDiscounts
                    ? (d, p) => {
                        draft.setField("doctorDiscountPct", d);
                        draft.setField("pharmacyDiscountPct", p);
                      }
                    : undefined
                }
                canEditDiscounts={canAddDiscounts}
              />
            </SectionCard>
          )}

          <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 2, flexWrap: "wrap", mt: 3 }}>
            <Button
              variant="outlined"
              size="large"
              startIcon={<SaveOutlinedIcon />}
              onClick={() => void draft.flush()}
              disabled={isCascadeRunning || !draft.loaded}
              sx={{ px: 3, py: 1.5, textTransform: "none", fontWeight: 600 }}
            >
              Save draft
            </Button>
            <Button
              variant="contained"
              size="large"
              color="success"
              startIcon={<SendIcon />}
              onClick={handleComplete}
              disabled={isCascadeRunning || !currentPrescription || !currentBill || !draft.loaded || draft.status === "saving" || draft.status === "error"}
              sx={{
                px: 4,
                py: 1.5,
                fontSize: "1rem",
                fontWeight: 600,
                textTransform: "none",
                boxShadow: 2,
                "&:hover": {
                  boxShadow: 4,
                  transform: "translateY(-1px)",
                },
                "&:disabled": {
                  boxShadow: 0,
                },
              }}
            >
              Complete Consultation & Send Prescription
            </Button>
          </Box>
          {draft.status === "error" && (
            <Typography variant="body2" color="error" sx={{ textAlign: "center", mt: 1 }}>
              The last save failed. Use Save draft or the retry link to save before completing.
            </Typography>
          )}
        </>
      )}

      {showCompletionModal && currentQueue && currentPatient && (
        <CompletionModal
          open={showCompletionModal}
          queueNumber={currentQueue.queueNumber}
          patientName={`${currentPatient.firstName} ${currentPatient.lastName}`}
          onClose={handleCloseCompletion}
        />
      )}

      <Backdrop open={isCascadeRunning || isResuming || !!error} sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Box sx={{ textAlign: "center", color: "white", maxWidth: 500, px: 3 }}>
          <CircularProgress color="inherit" sx={{ mb: 2 }} />
          <Typography variant="h6">
            {isResuming ? "Resuming consultation..." : isInitiating ? "Starting consultation..." : "Completing consultation..."}
          </Typography>
          {cascadeStep > 0 && !isResuming && (
            <Typography variant="body1" sx={{ mt: 1 }}>
              Step {cascadeStep} of {isInitiating ? INITIATION_STEPS : FINALIZATION_STEPS}
            </Typography>
          )}
          {error && (
            <>
              <Typography color="error" sx={{ mt: 2 }}>
                {error}
              </Typography>
              <Button
                variant="contained"
                color="error"
                sx={{ mt: 2 }}
                onClick={() => {
                  if (isInitiating) {
                    // Retry handled by hook
                  } else if (currentQueue && currentPrescription && currentBill) {
                    handleComplete();
                  }
                }}
              >
                Retry
              </Button>
            </>
          )}
          {resumeError && (
            <>
              <Typography color="error" sx={{ mt: 2 }}>
                {resumeError}
              </Typography>
              <Button
                variant="contained"
                color="error"
                sx={{ mt: 2 }}
                onClick={() => session.queueId ? resumeFromSession() : resumeFromBackendQueue()}
              >
                Retry
              </Button>
            </>
          )}
        </Box>
      </Backdrop>
    </Box>
  );
}
