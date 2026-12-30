import { useEffect, useSyncExternalStore } from "react";
import { clinicalTermService } from "../services/clinicalTermService";
import { ClinicalTerm, TermCategory } from "../types";

/**
 * One shared, in-memory copy of each clinical word list for the browser session. The suggestion
 * fields and the Settings page both read it, so a word added in one place is suggested everywhere
 * at once, without a reload. Lists are loaded once, on first use.
 */
export type LoadStatus = "idle" | "loading" | "ready" | "error";

export interface TermListState {
  status: LoadStatus;
  terms: ClinicalTerm[];
}

const EMPTY: TermListState = { status: "idle", terms: [] };

let state: Record<TermCategory, TermListState> = { SYMPTOM: EMPTY, DISEASE: EMPTY };
const listeners = new Set<() => void>();
const inFlight: Partial<Record<TermCategory, Promise<void>>> = {};

const byTerm = (a: ClinicalTerm, b: ClinicalTerm) => a.term.localeCompare(b.term, undefined, { sensitivity: "base" });

const set = (category: TermCategory, next: TermListState) => {
  state = { ...state, [category]: next };
  listeners.forEach((l) => l());
};

const setTerms = (category: TermCategory, terms: ClinicalTerm[]) =>
  set(category, { status: "ready", terms: [...terms].sort(byTerm) });

export const clinicalTermStore = {
  get: (category: TermCategory): TermListState => state[category],

  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Loads the list unless it is loaded or loading; `force` reloads it. Never throws. */
  load: (category: TermCategory, force = false): Promise<void> => {
    const current = state[category];
    if (!force && (current.status === "ready" || current.status === "loading")) {
      return inFlight[category] ?? Promise.resolve();
    }
    set(category, { ...current, status: "loading" });
    const request = Promise.resolve()
      .then(() => clinicalTermService.list(category))
      .then((terms) => setTerms(category, terms))
      .catch(() => set(category, { ...state[category], status: "error" }))
      .finally(() => {
        delete inFlight[category];
      });
    inFlight[category] = request;
    return request;
  },

  /** Adds a word on the server, then to the list. Throws the request error. */
  add: async (category: TermCategory, term: string): Promise<ClinicalTerm> => {
    const saved = await clinicalTermService.add(category, term);
    clinicalTermStore.upsert(saved);
    return saved;
  },

  /** Puts a saved word into its list (new or edited). */
  upsert: (term: ClinicalTerm) => {
    const others = state[term.category].terms.filter((t) => t.id !== term.id);
    setTerms(term.category, [...others, term]);
  },

  upsertMany: (category: TermCategory, terms: ClinicalTerm[]) => {
    const ids = new Set(terms.map((t) => t.id));
    setTerms(category, [...state[category].terms.filter((t) => !ids.has(t.id)), ...terms]);
  },

  remove: (category: TermCategory, id: string) => {
    setTerms(category, state[category].terms.filter((t) => t.id !== id));
  },

  /** Test helper: forget everything. */
  reset: () => {
    state = { SYMPTOM: EMPTY, DISEASE: EMPTY };
    listeners.forEach((l) => l());
  },
};

/** The current list for a category; loads it on mount when `autoLoad` is true. */
export function useClinicalTerms(category: TermCategory, autoLoad = true): TermListState {
  const snapshot = useSyncExternalStore(clinicalTermStore.subscribe, () => clinicalTermStore.get(category));
  useEffect(() => {
    if (autoLoad) void clinicalTermStore.load(category);
  }, [category, autoLoad]);
  return snapshot;
}
