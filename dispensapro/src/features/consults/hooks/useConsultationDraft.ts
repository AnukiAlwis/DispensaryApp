import { useCallback, useEffect, useRef, useState } from "react";
import { consultationDraftService } from "../services/consultationDraftService";
import {
  ConsultationDraft,
  ConsultationDraftField,
  ConsultationDraftUpdate,
} from "../types";

export type DraftSaveStatus = "loading" | "saved" | "dirty" | "saving" | "error";

export interface DraftValues {
  clinicalNotes: string;
  presentingComplaint: string;
  examinationFindings: string;
  workingDiagnosis: string;
  adviceToPatient: string;
  doctorDiscountPct: number;
  pharmacyDiscountPct: number;
}

const EMPTY_VALUES: DraftValues = {
  clinicalNotes: "",
  presentingComplaint: "",
  examinationFindings: "",
  workingDiagnosis: "",
  adviceToPatient: "",
  doctorDiscountPct: 0,
  pharmacyDiscountPct: 0,
};

const FIELDS = Object.keys(EMPTY_VALUES) as ConsultationDraftField[];

export const DEBOUNCE_MS = 1500;
const RETRY_DELAYS_MS = [2000, 4000, 8000];
const MAX_CONFLICT_RETRIES = 2;

const toValues = (draft: ConsultationDraft): DraftValues => ({
  clinicalNotes: draft.clinicalNotes ?? "",
  presentingComplaint: draft.presentingComplaint ?? "",
  examinationFindings: draft.examinationFindings ?? "",
  workingDiagnosis: draft.workingDiagnosis ?? "",
  adviceToPatient: draft.adviceToPatient ?? "",
  doctorDiscountPct: draft.doctorDiscountPct ?? 0,
  pharmacyDiscountPct: draft.pharmacyDiscountPct ?? 0,
});

/**
 * Server-backed consultation draft with autosave.
 *
 * - Edits are tracked per field and sent as partial updates, debounced 1.5 s after the last edit.
 * - `flush()` saves immediately (use it on tab switch, Save draft and before completing).
 * - Saves are also flushed when the page is hidden/closed and on unmount.
 * - Failed saves keep the text, retry with backoff (2 s, 4 s, 8 s) and then wait for a manual retry.
 * - A 409 reloads the latest saved version, keeps locally edited fields and shows a notice.
 */
export function useConsultationDraft(visitId: string | null) {
  const [values, setValues] = useState<DraftValues>(EMPTY_VALUES);
  const [status, setStatus] = useState<DraftSaveStatus>("loading");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const visitRef = useRef<string | null>(visitId);
  const valuesRef = useRef<DraftValues>(EMPTY_VALUES);
  const versionRef = useRef(0);
  const dirtyRef = useRef<Set<ConsultationDraftField>>(new Set());
  const failuresRef = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<boolean>>(Promise.resolve(true));

  const clearTimers = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (retryRef.current) clearTimeout(retryRef.current);
    debounceRef.current = null;
    retryRef.current = null;
  };

  const applyValues = (next: DraftValues) => {
    valuesRef.current = next;
    setValues(next);
  };

  // ---- save pipeline (serialised so two saves never race on the version) ----

  const doSave = useCallback(async (conflictRetries = 0): Promise<boolean> => {
    const vId = visitRef.current;
    if (!vId || dirtyRef.current.size === 0) return true;

    const keys = Array.from(dirtyRef.current);
    dirtyRef.current = new Set(); // edits made while saving re-add themselves

    const payload: ConsultationDraftUpdate = { version: versionRef.current };
    keys.forEach((k) => {
      (payload as any)[k] = valuesRef.current[k];
    });

    setStatus("saving");
    try {
      const saved = await consultationDraftService.save(vId, payload);
      if (visitRef.current !== vId) return true;

      versionRef.current = saved.version;
      failuresRef.current = 0;
      setLastSavedAt(saved.updatedAt ? new Date(saved.updatedAt) : new Date());

      if (dirtyRef.current.size > 0) {
        setStatus("dirty");
        scheduleSave();
      } else {
        setStatus("saved");
      }
      return true;
    } catch (err: any) {
      if (visitRef.current !== vId) return false;
      keys.forEach((k) => dirtyRef.current.add(k)); // never lose unsaved text

      if (err?.response?.status === 409 && err.response.data && conflictRetries < MAX_CONFLICT_RETRIES) {
        // Another window saved a newer version: take its values for fields we did not edit,
        // keep our edited fields, adopt its version and save again.
        const current = err.response.data as ConsultationDraft;
        const server = toValues(current);
        const merged = { ...valuesRef.current };
        FIELDS.forEach((f) => {
          if (!dirtyRef.current.has(f)) (merged as any)[f] = server[f];
        });
        versionRef.current = current.version;
        applyValues(merged);
        setNotice("This consultation was updated in another window. The latest saved version was loaded.");
        return doSave(conflictRetries + 1);
      }

      failuresRef.current += 1;
      setStatus("error");
      if (failuresRef.current <= RETRY_DELAYS_MS.length) {
        retryRef.current = setTimeout(() => {
          void runSave();
        }, RETRY_DELAYS_MS[failuresRef.current - 1]);
      }
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runSave = useCallback((): Promise<boolean> => {
    const next = queueRef.current.then(() => doSave());
    queueRef.current = next.catch(() => false);
    return next;
  }, [doSave]);

  const scheduleSave = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSave();
    }, DEBOUNCE_MS);
  }, [runSave]);

  // ---- public API ----

  const setField = useCallback(
    <K extends ConsultationDraftField>(field: K, value: DraftValues[K]) => {
      valuesRef.current = { ...valuesRef.current, [field]: value };
      setValues(valuesRef.current);
      dirtyRef.current.add(field);
      setStatus((s) => (s === "saving" ? s : "dirty"));
      scheduleSave();
    },
    [scheduleSave]
  );

  /** Saves everything now. Resolves true when nothing is left unsaved. Also used as the manual retry. */
  const flush = useCallback(async (): Promise<boolean> => {
    clearTimers();
    failuresRef.current = 0;
    await queueRef.current; // let an in-flight save finish first
    while (dirtyRef.current.size > 0) {
      const ok = await runSave();
      if (!ok) return false;
    }
    return true;
  }, [runSave]);

  const clearNotice = useCallback(() => setNotice(null), []);

  // ---- load on visit change ----

  useEffect(() => {
    visitRef.current = visitId;
    clearTimers();
    dirtyRef.current = new Set();
    failuresRef.current = 0;
    versionRef.current = 0;
    applyValues(EMPTY_VALUES);
    setLastSavedAt(null);
    setNotice(null);
    setLoaded(false);

    if (!visitId) {
      setStatus("loading");
      return;
    }

    let cancelled = false;
    setStatus("loading");
    consultationDraftService
      .get(visitId)
      .then((draft) => {
        if (cancelled) return;
        versionRef.current = draft.version;
        applyValues(toValues(draft));
        setLastSavedAt(draft.updatedAt && draft.version > 0 ? new Date(draft.updatedAt) : null);
        setStatus("saved");
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [visitId]);

  // ---- flush when the page is hidden/closed, and on unmount ----

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden" || document.visibilityState === undefined) {
        void flush();
      }
    };
    const onPageHide = () => {
      void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      void flush(); // best effort on unmount
      clearTimers();
    };
  }, [flush]);

  return {
    values,
    setField,
    status,
    lastSavedAt,
    flush,
    notice,
    clearNotice,
    loaded,
    /** True while edits are unsaved or a save is running or failed: Complete must wait. */
    hasUnsavedChanges: status === "dirty" || status === "saving" || status === "error",
  };
}
