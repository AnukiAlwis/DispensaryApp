import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveStatus = "saved" | "dirty" | "saving" | "error";

export const AUTOSAVE_DEBOUNCE_MS = 1500;

interface Options {
  /** The text as last saved on the server. */
  initial: string;
  /** Saves the whole text. Throw to report a failure. */
  save: (text: string) => Promise<void>;
  debounceMs?: number;
}

/**
 * Autosave for a single text box: saves `debounceMs` after the last keystroke, on page hide and on
 * unmount. A failed save keeps the text, shows an error, and `flush()` retries it.
 */
export function useAutosaveText({ initial, save, debounceMs = AUTOSAVE_DEBOUNCE_MS }: Options) {
  const [value, setValueState] = useState(initial);
  const [status, setStatus] = useState<AutosaveStatus>("saved");

  const valueRef = useRef(initial);
  const savedRef = useRef(initial);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const run = useCallback(async (): Promise<boolean> => {
    // never two saves at once: wait for the one in flight first
    if (inFlightRef.current) await inFlightRef.current.catch(() => undefined);
    if (valueRef.current === savedRef.current) {
      setStatus("saved");
      return true;
    }

    const text = valueRef.current;
    setStatus("saving");
    const attempt = saveRef.current(text);
    inFlightRef.current = attempt;
    try {
      await attempt;
      savedRef.current = text;
      if (valueRef.current !== savedRef.current) {
        // typed while saving: save the newer text next
        setStatus("dirty");
        schedule();
      } else {
        setStatus("saved");
      }
      return true;
    } catch {
      setStatus("error"); // the text stays in the box
      return false;
    } finally {
      inFlightRef.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const schedule = useCallback(() => {
    clearTimer();
    timerRef.current = setTimeout(() => {
      void run();
    }, debounceMs);
  }, [debounceMs, run]);

  const setValue = useCallback(
    (text: string) => {
      valueRef.current = text;
      setValueState(text);
      setStatus((s) => (s === "saving" ? s : "dirty"));
      schedule();
    },
    [schedule]
  );

  /** Saves now (also the manual retry after an error). */
  const flush = useCallback(async () => {
    clearTimer();
    return run();
  }, [run]);

  useEffect(() => {
    const onHide = () => {
      if (valueRef.current !== savedRef.current) void flush();
    };
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      if (valueRef.current !== savedRef.current) void flush(); // best effort on unmount
      clearTimer();
    };
  }, [flush]);

  return { value, setValue, status, flush };
}
