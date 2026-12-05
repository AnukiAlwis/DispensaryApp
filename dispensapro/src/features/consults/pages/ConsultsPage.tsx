import { useState, useEffect, useCallback, useRef } from "react";
import { Box, Button, Typography, Backdrop, CircularProgress } from "@mui/material";
import MedicalInformationOutlinedIcon from "@mui/icons-material/MedicalInformationOutlined";
import BiotechOutlinedIcon from "@mui/icons-material/BiotechOutlined";
import HealingOutlinedIcon from "@mui/icons-material/HealingOutlined";
import MedicationOutlinedIcon from "@mui/icons-material/MedicationOutlined";
import LocalPharmacyOutlinedIcon from "@mui/icons-material/LocalPharmacyOutlined";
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
import ConsultationWorkspace from "../components/ConsultationWorkspace/ConsultationWorkspace";
import ConsultationTabs, { ConsultationTabDef } from "../components/ConsultationWorkspace/ConsultationTabs";
import TabPanelFooter from "../components/ConsultationWorkspace/TabPanelFooter";
import ActionBar from "../components/ConsultationWorkspace/ActionBar";
import PrintableConsultation from "../components/ConsultationWorkspace/PrintableConsultation";
import { usePrintJob } from "../hooks/usePrintJob";
import { getCompleteBlockReason } from "../utils/canComplete";
import { buildConsultationPrintData } from "../utils/buildPrintData";
import { consultationDraftService } from "../services/consultationDraftService";
import { tenantService } from "../../../services/tenantService";
import { showSnackbar } from "../../../utils/showSnackbar";

/** Tab content for sections that arrive with later changes (consultation-clinical-tabs). */
function TabPlaceholder({ title }: { title: string }) {
  return (
    <Box sx={{ py: 4, textAlign: "center" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        This section will be available in an upcoming update.
      </Typography>
    </Box>
  );
}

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
  const [activeTab, setActiveTab] = useState(0);
  const [billCalculated, setBillCalculated] = useState(false);
  const [billStale, setBillStale] = useState(false);
  const [clinicName, setClinicName] = useState<string | null>(null);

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

  // A prescription change invalidates a calculated bill: the billing panel resets (via its key)
  // and, if it had been calculated, the bill is flagged stale until it is recalculated.
  const invalidateBill = () => {
    setBillingResetKey((prev) => prev + 1);
    setBillStale((stale) => stale || billCalculated);
    setBillCalculated(false);
  };

  const handleCalculatedChange = (calculated: boolean) => {
    setBillCalculated(calculated);
    if (calculated) setBillStale(false);
  };

  const handleItemAdded = (item: PrescriptionItem) => {
    setPrescriptionItems((prev) => [...prev, item]);
    invalidateBill();
  };

  const handlePrescriptionChanged = () => {
    invalidateBill();
  };

  const handleCalculate = async () => {
    if (!currentBill) return null;
    return await calculate(currentBill.id);
  };

  const handleComplete = async () => {
    if (!currentQueue || !currentPrescription || !currentBill) return;

    if (!draft.values.clinicalNotes.trim()) {
      setClinicalNotesError("Clinical notes are required before completing the consultation.");
      // The notes live on the first tab: open it, then bring the box into view.
      setActiveTab(0);
      setTimeout(
        () => document.getElementById("clinical-notes")?.scrollIntoView({ behavior: "smooth", block: "center" }),
        50
      );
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
    setBillCalculated(false);
    setBillStale(false);
    setActiveTab(0);
  };

  const isCascadeRunning = isInitiating || isFinalizing;

  // ---- printing ----
  const { printData, print } = usePrintJob();

  // The booking time is what the doctor sees in the patient header. The visit's own visitTime is
  // stored with a different timezone offset by the existing visit creation, so it is only a fallback.
  const currentVisitTime = () =>
    currentQueue?.createdAt ?? visitHistory.find((v) => v.id === currentPrescription?.visitId)?.visitTime ?? null;

  // The clinic name for the printout header. Quiet: printing works without it.
  useEffect(() => {
    if (status !== "active" || clinicName) return;
    tenantService
      .getCurrent()
      .then((t) => setClinicName(t.name))
      .catch(() => undefined);
  }, [status, clinicName]);

  /** Print the consultation as it is now. Pending edits are saved first so the printout matches. */
  const handlePrint = async () => {
    if (!currentPatient || !currentPrescription) return;
    const saved = await draft.flush();
    if (!saved) {
      showSnackbar("Your latest changes could not be saved, so the printout was not created. Retry saving first.", {
        severity: "error",
      });
      return;
    }
    print(
      buildConsultationPrintData({
        clinicName,
        patient: currentPatient,
        visitTime: currentVisitTime(),
        draft: draft.values,
        prescriptionItems,
      })
    );
  };

  /** Print from the completion modal: built from the SAVED record, not from the form state. */
  const handlePrintSaved = async () => {
    if (!currentPatient || !currentPrescription) return;
    try {
      const [saved, items] = await Promise.all([
        consultationDraftService.get(currentPrescription.visitId),
        prescriptionService.getItems(currentPrescription.id),
      ]);
      print(
        buildConsultationPrintData({
          clinicName,
          patient: currentPatient,
          visitTime: currentVisitTime(),
          draft: saved,
          prescriptionItems: items,
        })
      );
    } catch {
      showSnackbar("Could not load the saved consultation to print.", { severity: "error" });
    }
  };

  const completeBlockReason = getCompleteBlockReason({
    loaded: draft.loaded && !!currentPrescription && !!currentBill,
    running: isCascadeRunning,
    saveStatus: draft.status,
    billCalculated,
    billStale,
    hasPrescriptionItems: prescriptionItems.length > 0,
  });

  const consultationTabs: ConsultationTabDef[] = [
    {
      id: "diagnosis",
      label: "Preliminary Diagnosis",
      icon: <MedicalInformationOutlinedIcon />,
      content: (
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
      ),
    },
    {
      id: "investigations",
      label: "Investigations",
      icon: <BiotechOutlinedIcon />,
      content: <TabPlaceholder title="Investigations" />,
    },
    {
      id: "treatments",
      label: "Treatments",
      icon: <HealingOutlinedIcon />,
      content: <TabPlaceholder title="Treatments" />,
    },
    {
      id: "prescription",
      label: "Prescription",
      icon: <MedicationOutlinedIcon />,
      content: currentPrescription ? (
        <PrescriptionBuilder
          prescriptionId={currentPrescription.id}
          committedItems={prescriptionItems}
          disabled={isCascadeRunning}
          onItemAdded={handleItemAdded}
          onPrescriptionChanged={handlePrescriptionChanged}
        />
      ) : null,
    },
    {
      id: "outside",
      label: "Outside Prescription",
      icon: <LocalPharmacyOutlinedIcon />,
      content: <TabPlaceholder title="Outside Prescription" />,
    },
  ];

  /** Switching tabs saves pending edits first, so nothing typed is ever lost. */
  const changeTab = (index: number) => {
    if (index === activeTab) return;
    void draft.flush();
    setActiveTab(index);
  };

  return (
    <Box sx={{ p: 2 }}>
      <PageHeader
        title="Doctor Consultation Workspace"
        subtitle="Review the patient, record this consultation, and complete it."
      >
        {status === "active" && (
          <>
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
          </>
        )}
      </PageHeader>

      {status === "idle" && (
        <IdleQueueCard
          doctorId={doctorId}
          queues={queues}
          loading={isQueueLoading}
          error={queueError}
          onRefresh={fetchQueues}
          onStartConsultation={canCreateConsult ? handleStartConsultation : undefined}
        />
      )}

      {status === "active" && currentQueue && currentPatient && (
        <ConsultationWorkspace
          left={
            <>
              <ActivePatientHeader
                queue={currentQueue}
                patient={currentPatient}
                bookingDateTime={currentQueue.createdAt}
              />

              <Box sx={{ mb: 3 }}>
                <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 600 }}>
                  Current Consultation
                </Typography>
                <ConsultationTabs
                  tabs={consultationTabs}
                  activeIndex={activeTab}
                  onChange={changeTab}
                  footer={
                    <TabPanelFooter
                      step={activeTab + 1}
                      total={consultationTabs.length}
                      onPrevious={() => changeTab(Math.max(0, activeTab - 1))}
                      onNext={() => changeTab(Math.min(consultationTabs.length - 1, activeTab + 1))}
                    />
                  }
                />
              </Box>

              {currentBill && (
                <SectionCard title="Billing & Discounts">
                  <BillingSection
                    key={billingResetKey}
                    billId={currentBill.id}
                    hasPrescriptionItems={prescriptionItems.length > 0}
                    disabled={isCascadeRunning}
                    onCalculate={handleCalculate}
                    onCalculatedChange={handleCalculatedChange}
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

              <ActionBar
                onPrint={() => void handlePrint()}
                onSaveDraft={() => void draft.flush()}
                onComplete={handleComplete}
                completeBlockReason={completeBlockReason}
                disabled={isCascadeRunning || !draft.loaded}
              />
            </>
          }
          right={
            <SectionCard title="Past Visits" noPadding>
              <PastVisitsAccordion visits={visitHistory} />
            </SectionCard>
          }
        />
      )}

      {showCompletionModal && currentQueue && currentPatient && (
        <CompletionModal
          open={showCompletionModal}
          queueNumber={currentQueue.queueNumber}
          patientName={`${currentPatient.firstName} ${currentPatient.lastName}`}
          onClose={handleCloseCompletion}
          onPrint={() => void handlePrintSaved()}
        />
      )}

      {printData && <PrintableConsultation data={printData} />}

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
