import { PrescriptionItem, TreatmentItem } from "../types";

export type DiscountPanel = "doctor" | "treatment" | "pharmacy";

export const QUICK_DISCOUNTS = [0, 5, 10, 25, 50];

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** "LKR 1,500.00" */
export const formatLkr = (amount: number | null | undefined): string =>
  `LKR ${(amount ?? 0).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------- treatment fee typing

/** What the fee box accepts while typing: digits with at most one dot and two decimals. */
const FEE_TYPING = /^\d{0,8}(\.\d{0,2})?$/;

/** True for a fee string that may be kept in the form (empty, "12", "12.", "12.5", "12.50"). */
export const isAcceptableFeeInput = (value: string): boolean => FEE_TYPING.test(value);

export type FeeCheck = { valid: true; value: number | null } | { valid: false; message: string };

/** Full validation for a fee someone is about to commit (the add form). Empty means no charge. */
export const checkFee = (value: string): FeeCheck => {
  const text = value.trim();
  if (text === "") return { valid: true, value: null };
  const n = Number(text);
  if (!Number.isFinite(n)) return { valid: false, message: "Enter a valid amount" };
  if (n < 0) return { valid: false, message: "Fee cannot be negative" };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return { valid: false, message: "Use at most 2 decimal places" };
  if (n >= 100_000_000) return { valid: false, message: "Fee is too large" };
  return { valid: true, value: n };
};

/** The billed treatments charge: the sum of priced (> 0) fees. Unpriced treatments are not billed. */
export const treatmentCharges = (treatments: TreatmentItem[]): number =>
  round2(
    treatments.reduce((sum, t) => {
      const fee = checkFee(t.fee);
      return fee.valid && fee.value !== null && fee.value > 0 ? sum + fee.value : sum;
    }, 0)
  );

// ---------------------------------------------------------------- prescription amounts

/** Amount for one prescription row: quantity x the medicine's unit price. */
export const itemAmount = (item: PrescriptionItem): number => {
  const unitPrice = item.unitPrice ?? item.medicine?.sellPrice ?? 0;
  return round2((item.qtyPrescribed ?? 0) * unitPrice);
};

/** Medicine total: the sum of the row amounts. */
export const medicineTotal = (items: PrescriptionItem[]): number =>
  round2(items.reduce((sum, item) => sum + itemAmount(item), 0));

// ---------------------------------------------------------------- bill breakdown

/** amount minus its discount percentage, rounded to 2 decimals. */
export const net = (amount: number, pct: number): number => round2(amount - (amount * clampPct(pct)) / 100);

export const clampPct = (pct: number): number => {
  if (!Number.isFinite(pct)) return 0;
  return Math.min(100, Math.max(0, pct));
};

export interface BillBreakdownInput {
  doctorFee: number;
  treatmentTotal: number;
  medicineTotal: number;
  doctorPct: number;
  treatmentPct: number;
  pharmacyPct: number;
}

export interface BillBreakdown {
  doctorNet: number;
  treatmentNet: number;
  pharmacyNet: number;
  total: number;
  /** Total discount given across the three panels. */
  saved: number;
}

/** Doctor, treatments and pharmacy nets, the total, and the amount saved. Mirrors the server's totals. */
export const computeBreakdown = (i: BillBreakdownInput): BillBreakdown => {
  const doctorNet = net(i.doctorFee, i.doctorPct);
  const treatmentNet = net(i.treatmentTotal, i.treatmentPct);
  const pharmacyNet = net(i.medicineTotal, i.pharmacyPct);
  const total = round2(doctorNet + treatmentNet + pharmacyNet);
  const gross = round2(i.doctorFee + i.treatmentTotal + i.medicineTotal);
  return { doctorNet, treatmentNet, pharmacyNet, total, saved: round2(gross - total) };
};
