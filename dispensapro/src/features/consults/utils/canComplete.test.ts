import { CompleteState, canComplete, getCompleteBlockReason } from "./canComplete";

const ready: CompleteState = {
  loaded: true,
  running: false,
  saveStatus: "saved",
  billCalculated: true,
  billStale: false,
};

const reason = (over: Partial<CompleteState>) => getCompleteBlockReason({ ...ready, ...over });

describe("getCompleteBlockReason", () => {
  test("allowed when loaded, saved and the bill is calculated and current", () => {
    expect(reason({})).toBeNull();
    expect(canComplete(ready)).toBe(true);
  });

  test("blocked until the draft is loaded", () => {
    expect(reason({ loaded: false })).toMatch(/loading/i);
  });

  test("blocked while a cascade is running", () => {
    expect(reason({ running: true })).toMatch(/completing/i);
  });

  test("blocked while saving or with unsaved edits", () => {
    expect(reason({ saveStatus: "saving" })).toMatch(/saving/i);
    expect(reason({ saveStatus: "dirty" })).toMatch(/saving/i);
  });

  test("blocked after a failed save, with a retry hint", () => {
    expect(reason({ saveStatus: "error" })).toMatch(/failed.*retry/i);
  });

  test("blocked until the bill is calculated", () => {
    expect(reason({ billCalculated: false })).toMatch(/calculate the bill/i);
  });

  test("blocked when the prescription or a treatment fee changed after calculation", () => {
    expect(reason({ billStale: true })).toMatch(/recalculate/i);
    expect(reason({ billCalculated: false, billStale: true })).toMatch(/recalculate/i);
  });

  test("the bill must be calculated even when nothing was prescribed", () => {
    // there is no special case for an empty prescription: the server requires a calculated bill too
    expect(reason({ billCalculated: false })).not.toBeNull();
  });

  test("a failed save is reported before the bill reason", () => {
    expect(reason({ saveStatus: "error", billCalculated: false })).toMatch(/failed/i);
  });
});
