import { useState, useEffect, useCallback, useRef } from "react";
import { Box, Button, Typography, Backdrop, CircularProgress } from "@mui/material";
import MedicalInformationOutlinedIcon from "@mui/icons-material/MedicalInformationOutlined";
import BiotechOutlinedIcon from "@mui/icons-material/BiotechOutlined";
import HealingOutlinedIcon from "@mui/icons-material/HealingOutlined";
import MedicationOutlinedIcon from "@mui/icons-material/MedicationOutlined";
import LocalPharmacyOutlinedIcon from "@mui/icons-material/LocalPharmacyOutlined";
import { useSelector, useDispatch } from "react-redux";
import { useSearchParams } from "react-router-dom";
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
import { DraftLists, InvestigationItem, OutsidePrescriptionItem, Prescription, Bill, PrescriptionItem, TreatmentItem } from "../types";
import { Visit } from "../../visits/types";
import { useConsultation, FINALIZATION_STEPS, INITIATION_STEPS } from "../hooks/useConsultation";
import { useConsultationDraft } from "../hooks/useConsultationDraft";
import { useHasPermission } from "../../../hooks/usePermissions";
import IdleQueueCard from "../components/IdleQueueCard";
import PatientInfoCard from "../components/PatientContext/PatientInfoCard";
import SocialSummaryCard from "../components/PatientContext/SocialSummaryCard";
import HistorySummaryCard from "../components/PatientContext/HistorySummaryCard";
import VisitHistoryTimeline from "../components/PatientContext/VisitHistoryTimeline";
import PrescriptionBuilder from "../components/PrescriptionBuilder";
import BillingSection from "../components/BillingSection";
import DiagnosisTab from "../components/ClinicalTabs/DiagnosisTab";
import InvestigationsTab from "../components/ClinicalTabs/InvestigationsTab";
import TreatmentsTab from "../components/ClinicalTabs/TreatmentsTab";
import OutsidePrescriptionTab from "../components/ClinicalTabs/OutsidePrescriptionTab";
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
import { consultationSectionService } from "../services/consultationSectionService";
import { DiscountPanel, medicineTotal as sumMedicineTotal, treatmentCharges as sumTreatmentCharges } from "../utils/billing";
import { tenantService } from "../../../services/tenantService";
import { showSnackbar } from "../../../utils/showSnackbar";

export default function ConsultsPage() {
  const dispatch = useDispatch();
  const session = useSelector((state: RootState) => state.consultationSession);
  const user = useSelector((state: RootState) => state.user.userDetails);
  const doctorId = user?.id || getUserIdFromToken() || "";

  const canCreateConsult = useHasPermission("CONSULT_CREATE");
  const canEditConsult = useHasPermission("CONSULT_EDIT");
  const canEditPatient = useHasPermission("PATIENT_EDIT");
  const canEditPatientContext = canEditConsult || canEditPatient;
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
  const [prescriptionItems, setPrescriptionItems] = useState<PrescriptionItem[]>([]);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [isCalculating, setIsCalculating] = useState(false);
  const [clinicName, setClinicName] = useState<string | null>(null);

  const isResumingRef = useRef(false);
  // ?start=<queueId> from the Dashboard's "Start consultation" button
  const [searchParams, setSearchParams] = useSearchParams();
  const startQueueId = searchParams.get("start");
  const startHandledRef = useRef(false);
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

  // The bill is read from the server: calculatedAt / isStale drive the three billing states and
  // survive reloads and other devices. Re-read it whenever something that can change it was saved.
  const billId = currentBill?.id;
  const lastCalculatedAt = useRef<string | null | undefined>(null);
  lastCalculatedAt.current = currentBill?.calculatedAt;
  /**
   * Re-reads the bill. After a prescription or treatment change the server recalculates an
   * already-calculated bill by itself; `changeLabel` names the change so the doctor is told plainly.
   */
  const refreshBill = useCallback(
    async (changeLabel?: string) => {
      if (!billId) return;
      const before = lastCalculatedAt.current;
      try {
        const bill = await billingService.getById(billId);
        setCurrentBill(bill);
        if (changeLabel && before && bill.calculatedAt && bill.calculatedAt !== before && !bill.isStale) {
          showSnackbar(`Bill updated to include the ${changeLabel}. Discounts were kept.`, { severity: "info" });
        }
      } catch {
        // the shared client already reported the error
      }
    },
    [billId]
  );

  // Server-backed draft (text, discounts and the three lists): autosaved and restored from the database.
  const draft = useConsultationDraft(currentPrescription?.visitId ?? null, {
    // a treatment fee change can make the bill stale: ask the server again
    onSectionSaved: (section) => {
      if (section === "treatments") void refreshBill("treatment change");
    },
  });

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

  // Adding a prescription item makes the server flag the bill as needing recalculation.
  // Start the consultation the Dashboard asked for. The request is decided once, as soon as the
  // queue has loaded and any resume has finished: it is never kept for later, so finishing another
  // consultation can't start this one without the doctor asking.
  useEffect(() => {
    if (!startQueueId || startHandledRef.current) return;
    if (isResuming || isQueueLoading || lastFetchedIdRef.current !== doctorId) return;
    startHandledRef.current = true;
    const clearParam = () => {
      const next = new URLSearchParams(searchParams);
      next.delete("start");
      setSearchParams(next, { replace: true });
    };
    const queue = queues.find((q) => q.id === startQueueId);
    if (!canCreateConsult) {
      clearParam();
      return;
    }
    if (status !== "idle" || queues.some((q) => q.status === "IN_PROGRESS")) {
      showSnackbar("Finish the current consultation first, then start the next patient.", { severity: "info" });
      clearParam();
      return;
    }
    if (!queue || queue.status !== "CHECKED_IN_WAITING") {
      showSnackbar("That patient is no longer waiting. Pick the next patient from the queue.", { severity: "info" });
      clearParam();
      return;
    }
    clearParam();
    void handleStartConsultation(queue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startQueueId, status, isResuming, isQueueLoading, queues, doctorId, canCreateConsult]);

  const handleItemAdded = (item: PrescriptionItem) => {
    setPrescriptionItems((prev) => [...prev, item]);
    void refreshBill("new medicine");
  };

  const handlePrescriptionChanged = () => {
    // handled by handleItemAdded (items can only be added today)
  };

  const handleCalculate = async () => {
    if (!currentBill) return;
    setIsCalculating(true);
    try {
      await billingService.calculate(currentBill.id);
      await refreshBill();
    } catch {
      // the shared client already reported the error
    } finally {
      setIsCalculating(false);
    }
  };

  const handleDiscountChange = (panel: DiscountPanel, value: number) => {
    const field = panel === "doctor" ? "doctorDiscountPct" : panel === "treatment" ? "treatmentDiscountPct" : "pharmacyDiscountPct";
    draft.setField(field, value);
  };

  const handleComplete = async () => {
    if (!currentQueue || !currentPrescription || !currentBill) return;

    // Completion reads the SAVED draft, so save any pending edits first and stop if that fails.
    const saved = await draft.flush();
    if (!saved) {
      showSnackbar("Your latest changes could not be saved. Retry saving before completing.", { severity: "error" });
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
    setPrescriptionItems([]);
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
        lists: draft.lists,
        prescriptionItems,
      })
    );
  };

  /** Print from the completion modal: built from the SAVED record, not from the form state. */
  const handlePrintSaved = async () => {
    if (!currentPatient || !currentPrescription) return;
    const visitId = currentPrescription.visitId;
    try {
      const [saved, items, investigations, treatments, outside] = await Promise.all([
        consultationDraftService.get(visitId),
        prescriptionService.getItems(currentPrescription.id),
        consultationSectionService.get<InvestigationItem>(visitId, "investigations"),
        consultationSectionService.get<TreatmentItem>(visitId, "treatments"),
        consultationSectionService.get<OutsidePrescriptionItem>(visitId, "outsidePrescription"),
      ]);
      const savedLists: DraftLists = {
        investigations: investigations.items,
        treatments: treatments.items,
        outsidePrescription: outside.items,
      };
      print(
        buildConsultationPrintData({
          clinicName,
          patient: currentPatient,
          visitTime: currentVisitTime(),
          draft: saved,
          lists: savedLists,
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
    billCalculated: !!currentBill?.calculatedAt,
    billStale: !!currentBill?.isStale,
  });

  const consultationTabs: ConsultationTabDef[] = [
    {
      id: "diagnosis",
      label: "Preliminary Diagnosis",
      icon: <MedicalInformationOutlinedIcon />,
      content: <DiagnosisTab values={draft.values} onChange={(field, value) => draft.setField(field, value)} disabled={isCascadeRunning} />,
    },
    {
      id: "investigations",
      label: "Investigations",
      icon: <BiotechOutlinedIcon />,
      content: (
        <InvestigationsTab items={draft.lists.investigations} onChange={(items) => draft.setList("investigations", items)} disabled={isCascadeRunning} />
      ),
    },
    {
      id: "treatments",
      label: "Treatments",
      icon: <HealingOutlinedIcon />,
      content: (
        <TreatmentsTab
          items={draft.lists.treatments}
          onChange={(items) => draft.setList("treatments", items)}
          advice={draft.values.adviceToPatient}
          onAdviceChange={(value) => draft.setField("adviceToPatient", value)}
          disabled={isCascadeRunning}
        />
      ),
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
      content: (
        <OutsidePrescriptionTab
          items={draft.lists.outsidePrescription}
          onChange={(items) => draft.setList("outsidePrescription", items)}
          disabled={isCascadeRunning}
        />
      ),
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
              <PatientInfoCard
                patient={currentPatient}
                queueNumber={currentQueue.queueNumber}
                bookingTime={currentQueue.createdAt}
                canEditAllergies={canEditPatientContext}
                onPatientChange={setCurrentPatient}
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
                    bill={currentBill}
                    prescriptionItemCount={prescriptionItems.length}
                    medicineCost={sumMedicineTotal(prescriptionItems)}
                    treatmentCharges={sumTreatmentCharges(draft.lists.treatments)}
                    discounts={{
                      doctor: draft.values.doctorDiscountPct,
                      treatment: draft.values.treatmentDiscountPct,
                      pharmacy: draft.values.pharmacyDiscountPct,
                    }}
                    canEditDiscounts={canAddDiscounts}
                    disabled={isCascadeRunning}
                    isCalculating={isCalculating}
                    onCalculate={() => void handleCalculate()}
                    onReviewPrescription={() => changeTab(3)}
                    onDiscountChange={handleDiscountChange}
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
            <>
              {/* keyed by patient so each patient starts with their own text */}
              <SocialSummaryCard
                key={`social-${currentPatient.id}`}
                patient={currentPatient}
                canEdit={canEditPatientContext}
                onPatientChange={setCurrentPatient}
              />
              <HistorySummaryCard
                key={`history-${currentPatient.id}`}
                patient={currentPatient}
                canEdit={canEditPatientContext}
                onPatientChange={setCurrentPatient}
              />
              {currentPatient.id && <VisitHistoryTimeline key={`visits-${currentPatient.id}`} patientId={currentPatient.id} />}
            </>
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
