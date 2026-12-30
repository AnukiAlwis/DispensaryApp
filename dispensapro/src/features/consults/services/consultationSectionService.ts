import apiClient from "../../../services/apiClient";
import {
  InvestigationItem,
  ListSectionKey,
  OutsidePrescriptionItem,
  SectionListResult,
  TreatmentItem,
} from "../types";

// Saves are autosaved, retried and reported by the draft hook, so suppress the global error snackbar.
const QUIET = { suppressSnackbar: true };

const PATHS: Record<ListSectionKey, string> = {
  investigations: "investigations",
  treatments: "treatments",
  outsidePrescription: "outside-prescription",
};

interface WireInvestigation {
  test: string;
  notes?: string | null;
}
interface WireTreatment {
  name: string;
  notes?: string | null;
  fee?: number | null;
}
interface WireOutside {
  drug: string;
  dose?: string | null;
  frequency?: string | null;
  days?: number | null;
  notes?: string | null;
}

const filled = (value: string) => value.trim().length > 0;

/** Parse a typed number; null for empty or not-a-number (the server validates ranges and decimals). */
const toNumber = (value: string): number | null => {
  if (!filled(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

// ---- wire <-> UI conversions. Rows missing their required name are still being typed: they stay in
// the form but are not sent (the server rejects blank names).

export const investigationsToWire = (items: InvestigationItem[]): WireInvestigation[] =>
  items.filter((i) => filled(i.test)).map((i) => ({ test: i.test.trim(), notes: i.notes || null }));

export const treatmentsToWire = (items: TreatmentItem[]): WireTreatment[] =>
  items
    .filter((t) => filled(t.name))
    .map((t) => ({ name: t.name.trim(), notes: t.notes || null, fee: toNumber(t.fee) }));

export const outsideToWire = (items: OutsidePrescriptionItem[]): WireOutside[] =>
  items
    .filter((o) => filled(o.drug))
    .map((o) => ({
      drug: o.drug.trim(),
      dose: o.dose || null,
      frequency: o.frequency || null,
      days: toNumber(o.days),
      notes: o.notes || null,
    }));

const investigationsFromWire = (items: WireInvestigation[]): InvestigationItem[] =>
  items.map((i) => ({ test: i.test, notes: i.notes ?? "" }));

const treatmentsFromWire = (items: WireTreatment[]): TreatmentItem[] =>
  items.map((t) => ({
    name: t.name,
    notes: t.notes ?? "",
    fee: t.fee === null || t.fee === undefined || t.fee === 0 ? "" : String(t.fee),
  }));

const outsideFromWire = (items: WireOutside[]): OutsidePrescriptionItem[] =>
  items.map((o) => ({
    drug: o.drug,
    dose: o.dose ?? "",
    frequency: o.frequency ?? "",
    days: o.days === null || o.days === undefined ? "" : String(o.days),
    notes: o.notes ?? "",
  }));

type Wire = WireInvestigation | WireTreatment | WireOutside;

const fromWire = (section: ListSectionKey, items: Wire[]) => {
  if (section === "investigations") return investigationsFromWire(items as WireInvestigation[]);
  if (section === "treatments") return treatmentsFromWire(items as WireTreatment[]);
  return outsideFromWire(items as WireOutside[]);
};

const toWire = (section: ListSectionKey, items: unknown[]): Wire[] => {
  if (section === "investigations") return investigationsToWire(items as InvestigationItem[]);
  if (section === "treatments") return treatmentsToWire(items as TreatmentItem[]);
  return outsideToWire(items as OutsidePrescriptionItem[]);
};

export const consultationSectionService = {
  /** Loads one list section (also returns the draft version it belongs to). */
  get: async <T>(visitId: string, section: ListSectionKey): Promise<SectionListResult<T>> => {
    const res = await apiClient.get<{ version: number; items: Wire[] }>(`/visits/${visitId}/${PATHS[section]}`);
    return { version: res.data.version, items: fromWire(section, res.data.items) as unknown as T[] };
  },

  /** Replaces the whole list. The server returns the new draft version. */
  save: async <T>(
    visitId: string,
    section: ListSectionKey,
    version: number,
    items: unknown[]
  ): Promise<SectionListResult<T>> => {
    const res = await apiClient.put<{ version: number; items: Wire[] }>(
      `/visits/${visitId}/${PATHS[section]}`,
      { version, items: toWire(section, items) },
      QUIET
    );
    return { version: res.data.version, items: fromWire(section, res.data.items) as unknown as T[] };
  },
};
