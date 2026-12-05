import { PrescriptionItem, TreatmentItem } from "../types";
import {
  checkFee,
  clampPct,
  computeBreakdown,
  formatLkr,
  isAcceptableFeeInput,
  itemAmount,
  medicineTotal,
  net,
  treatmentCharges,
} from "./billing";

const rx = (qty: number, unitPrice?: number | null, sellPrice?: number): PrescriptionItem =>
  ({
    prescriptionId: "p",
    medicineId: "m",
    dosage: "1",
    frequency: "x",
    durationDays: 1,
    instructions: "",
    qtyPrescribed: qty,
    unitPrice,
    medicine: sellPrice === undefined ? undefined : ({ sellPrice } as any),
  }) as PrescriptionItem;

const tr = (fee: string): TreatmentItem => ({ name: "t", notes: "", fee });

describe("prescription amounts", () => {
  test("a row amount is quantity x unit price", () => {
    expect(itemAmount(rx(14, 5))).toBe(70);
  });

  test("falls back to the medicine's sell price for items just added in this session", () => {
    expect(itemAmount(rx(3, undefined, 12.5))).toBe(37.5);
  });

  test("no price means zero, never NaN", () => {
    expect(itemAmount(rx(3))).toBe(0);
  });

  test("the medicine total is the sum of the row amounts", () => {
    expect(medicineTotal([rx(14, 5), rx(3, 12.5), rx(1, 63.5)])).toBe(171); // 70 + 37.5 + 63.5
    expect(medicineTotal([])).toBe(0);
  });
});

describe("treatment charges", () => {
  test("sums priced treatments only", () => {
    expect(treatmentCharges([tr("600"), tr("250.50"), tr(""), tr("0")])).toBe(850.5);
  });

  test("unpriced treatments are not billed", () => {
    expect(treatmentCharges([tr(""), tr("0"), tr("0.00")])).toBe(0);
    expect(treatmentCharges([])).toBe(0);
  });
});

describe("fee validation", () => {
  test("empty is allowed and means no charge", () => {
    expect(checkFee("")).toEqual({ valid: true, value: null });
    expect(checkFee("   ")).toEqual({ valid: true, value: null });
  });

  test("zero and two decimals are valid", () => {
    expect(checkFee("0")).toEqual({ valid: true, value: 0 });
    expect(checkFee("600.5")).toEqual({ valid: true, value: 600.5 });
    expect(checkFee("600.50")).toEqual({ valid: true, value: 600.5 });
  });

  test("negative fees are rejected with a message", () => {
    const result = checkFee("-50");
    expect(result.valid).toBe(false);
    expect(result.valid === false && result.message).toMatch(/negative/i);
  });

  test("three decimal places are rejected", () => {
    const result = checkFee("100.555");
    expect(result.valid).toBe(false);
    expect(result.valid === false && result.message).toMatch(/2 decimal/i);
  });

  test("text is rejected", () => {
    expect(checkFee("abc").valid).toBe(false);
    expect(checkFee("1e3").valid).toBe(false);
  });

  test("typing accepts partial numbers but not minus signs or a third decimal", () => {
    ["", "1", "12.", "12.5", "12.50", ".5"].forEach((v) => expect(isAcceptableFeeInput(v)).toBe(true));
    ["-1", "12.555", "1,000", "1e3", "abc"].forEach((v) => expect(isAcceptableFeeInput(v)).toBe(false));
  });
});

describe("bill breakdown", () => {
  test("matches the spec example: 1000@10% + 600@0% + 500@20% = 1900, saved 200", () => {
    const b = computeBreakdown({
      doctorFee: 1000,
      treatmentTotal: 600,
      medicineTotal: 500,
      doctorPct: 10,
      treatmentPct: 0,
      pharmacyPct: 20,
    });
    expect(b.doctorNet).toBe(900);
    expect(b.treatmentNet).toBe(600);
    expect(b.pharmacyNet).toBe(400);
    expect(b.total).toBe(1900);
    expect(b.saved).toBe(200);
  });

  test("without treatments it is the two-panel total", () => {
    const b = computeBreakdown({ doctorFee: 1500, treatmentTotal: 0, medicineTotal: 171, doctorPct: 0, treatmentPct: 0, pharmacyPct: 0 });
    expect(b.total).toBe(1671);
    expect(b.saved).toBe(0);
  });

  test("each discount applies only to its own panel", () => {
    const b = computeBreakdown({ doctorFee: 1000, treatmentTotal: 800, medicineTotal: 500, doctorPct: 0, treatmentPct: 50, pharmacyPct: 0 });
    expect(b.doctorNet).toBe(1000);
    expect(b.treatmentNet).toBe(400);
    expect(b.pharmacyNet).toBe(500);
    expect(b.saved).toBe(400);
  });

  test("100% discount makes a panel free", () => {
    expect(net(1500, 100)).toBe(0);
  });

  test("percentages are clamped to 0-100", () => {
    expect(clampPct(150)).toBe(100);
    expect(clampPct(-5)).toBe(0);
    expect(clampPct(NaN)).toBe(0);
    expect(net(1000, 150)).toBe(0);
  });
});

describe("formatLkr", () => {
  test("two decimals with thousands separators", () => {
    expect(formatLkr(1500)).toBe("LKR 1,500.00");
    expect(formatLkr(0)).toBe("LKR 0.00");
    expect(formatLkr(null)).toBe("LKR 0.00");
  });
});
