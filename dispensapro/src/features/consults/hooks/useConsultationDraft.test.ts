import { renderHook, act } from "@testing-library/react";
import { useConsultationDraft, DEBOUNCE_MS } from "./useConsultationDraft";
import { consultationDraftService } from "../services/consultationDraftService";
import { consultationSectionService } from "../services/consultationSectionService";
import { ConsultationDraft, TreatmentItem } from "../types";

jest.mock("../services/consultationDraftService", () => ({
  consultationDraftService: {
    get: jest.fn(),
    save: jest.fn(),
    complete: jest.fn(),
  },
}));

jest.mock("../services/consultationSectionService", () => ({
  consultationSectionService: {
    get: jest.fn(),
    save: jest.fn(),
  },
}));

const svc = consultationDraftService as jest.Mocked<typeof consultationDraftService>;
const sections = consultationSectionService as jest.Mocked<typeof consultationSectionService>;

const draft = (over: Partial<ConsultationDraft> = {}): ConsultationDraft => ({
  visitId: "v1",
  clinicalNotes: null,
  presentingComplaint: null,
  examinationFindings: null,
  workingDiagnosis: null,
  adviceToPatient: null,
  doctorDiscountPct: null,
  pharmacyDiscountPct: null,
  treatmentDiscountPct: null,
  status: "ACTIVE",
  version: 0,
  updatedAt: null,
  ...over,
});

const treatment = (name: string, fee = ""): TreatmentItem => ({ name, notes: "", fee });

// Let pending promise callbacks run
const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const setup = async (initial: ConsultationDraft = draft(), onSectionSaved?: (s: any) => void) => {
  svc.get.mockResolvedValue(initial);
  sections.get.mockResolvedValue({ version: initial.version, items: [] });
  const view = renderHook(() => useConsultationDraft("v1", { onSectionSaved }));
  await settle();
  return view;
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.resetAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

test("loads the saved draft and its three lists", async () => {
  svc.get.mockResolvedValue(draft({ workingDiagnosis: "flu", doctorDiscountPct: 10, version: 3, updatedAt: "2026-12-05T10:42:00" }));
  sections.get.mockImplementation(async (_visit: string, section: string) => {
    if (section === "investigations") return { version: 3, items: [{ test: "FBC", notes: "" }] } as any;
    if (section === "treatments") return { version: 3, items: [treatment("Nebulisation", "600")] } as any;
    return { version: 3, items: [] } as any;
  });

  const { result } = renderHook(() => useConsultationDraft("v1"));
  await settle();

  expect(result.current.loaded).toBe(true);
  expect(result.current.values.workingDiagnosis).toBe("flu");
  expect(result.current.values.doctorDiscountPct).toBe(10);
  expect(result.current.lists.investigations).toEqual([{ test: "FBC", notes: "" }]);
  expect(result.current.lists.treatments[0].fee).toBe("600");
  expect(result.current.status).toBe("saved");
  expect(result.current.lastSavedAt).not.toBeNull();
});

test("saves only the changed field 1.5 s after typing stops", async () => {
  const { result } = await setup(draft({ version: 2 }));
  svc.save.mockResolvedValue(draft({ workingDiagnosis: "sore throat", version: 3, updatedAt: "2026-12-05T10:43:00" }));

  act(() => result.current.setField("workingDiagnosis", "sore throat"));
  expect(result.current.status).toBe("dirty");

  await act(async () => {
    jest.advanceTimersByTime(DEBOUNCE_MS - 100);
  });
  expect(svc.save).not.toHaveBeenCalled(); // still debouncing

  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  await settle();

  expect(svc.save).toHaveBeenCalledTimes(1);
  expect(svc.save).toHaveBeenCalledWith("v1", { version: 2, workingDiagnosis: "sore throat" });
  expect(result.current.status).toBe("saved");
  expect(result.current.lastSavedAt).not.toBeNull();
});

test("flush saves immediately and uses the incremented version next time", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save
    .mockResolvedValueOnce(draft({ workingDiagnosis: "a", version: 1, updatedAt: "2026-12-05T10:00:00" }))
    .mockResolvedValueOnce(draft({ workingDiagnosis: "a", adviceToPatient: "rest", version: 2, updatedAt: "2026-12-05T10:01:00" }));

  act(() => result.current.setField("workingDiagnosis", "a"));
  let ok = false;
  await act(async () => {
    ok = await result.current.flush();
  });
  expect(ok).toBe(true);

  act(() => result.current.setField("adviceToPatient", "rest"));
  await act(async () => {
    await result.current.flush();
  });

  expect(svc.save).toHaveBeenNthCalledWith(1, "v1", { version: 0, workingDiagnosis: "a" });
  expect(svc.save).toHaveBeenNthCalledWith(2, "v1", { version: 1, adviceToPatient: "rest" });
});

test("a failed save keeps the text, shows an error and a manual retry succeeds", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save.mockRejectedValueOnce({ response: { status: 500 } });

  act(() => result.current.setField("workingDiagnosis", "keep me"));
  let ok = true;
  await act(async () => {
    ok = await result.current.flush();
  });

  expect(ok).toBe(false);
  expect(result.current.status).toBe("error");
  expect(result.current.values.workingDiagnosis).toBe("keep me");
  expect(result.current.hasUnsavedChanges).toBe(true);

  svc.save.mockResolvedValueOnce(draft({ workingDiagnosis: "keep me", version: 1, updatedAt: "2026-12-05T10:05:00" }));
  await act(async () => {
    ok = await result.current.flush();
  });

  expect(ok).toBe(true);
  expect(result.current.status).toBe("saved");
  expect(svc.save).toHaveBeenLastCalledWith("v1", { version: 0, workingDiagnosis: "keep me" });
});

test("automatically retries a failed save with backoff", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save
    .mockRejectedValueOnce({ response: { status: 503 } })
    .mockResolvedValueOnce(draft({ workingDiagnosis: "x", version: 1, updatedAt: "2026-12-05T10:06:00" }));

  act(() => result.current.setField("workingDiagnosis", "x"));
  await act(async () => {
    jest.advanceTimersByTime(DEBOUNCE_MS + 10);
  });
  await settle();
  expect(result.current.status).toBe("error");

  await act(async () => {
    jest.advanceTimersByTime(2100); // first backoff is 2 s
  });
  await settle();

  expect(svc.save).toHaveBeenCalledTimes(2);
  expect(result.current.status).toBe("saved");
});

test("409 loads the latest version, keeps our edited field and shows a notice", async () => {
  const { result } = await setup(draft({ version: 1, workingDiagnosis: "old" }));
  const serverCurrent = draft({
    version: 4,
    workingDiagnosis: "changed elsewhere",
    presentingComplaint: "server complaint",
    updatedAt: "2026-12-05T10:09:00",
  });
  svc.save
    .mockRejectedValueOnce({ response: { status: 409, data: serverCurrent } })
    .mockResolvedValueOnce({ ...serverCurrent, version: 5, adviceToPatient: "rest" });

  act(() => result.current.setField("adviceToPatient", "rest"));
  await act(async () => {
    await result.current.flush();
  });

  // retried against the server's version, sending only our edited field
  expect(svc.save).toHaveBeenNthCalledWith(2, "v1", { version: 4, adviceToPatient: "rest" });
  // fields we did not edit were refreshed from the server
  expect(result.current.values.presentingComplaint).toBe("server complaint");
  expect(result.current.values.workingDiagnosis).toBe("changed elsewhere");
  expect(result.current.values.adviceToPatient).toBe("rest");
  expect(result.current.notice).toMatch(/updated in another window/i);
  expect(result.current.status).toBe("saved");
});

test("flush with nothing to save resolves true without calling the server", async () => {
  const { result } = await setup();
  let ok = false;
  await act(async () => {
    ok = await result.current.flush();
  });
  expect(ok).toBe(true);
  expect(svc.save).not.toHaveBeenCalled();
  expect(sections.save).not.toHaveBeenCalled();
});

// ------------------------------------------------------------------ list sections

test("a list is saved whole, debounced, and its saved version is adopted", async () => {
  const onSectionSaved = jest.fn();
  const { result } = await setup(draft({ version: 2 }), onSectionSaved);
  sections.save.mockResolvedValue({ version: 3, items: [treatment("Nebulisation", "600")] } as any);

  act(() => result.current.setList("treatments", [treatment("Nebulisation", "600")]));
  expect(result.current.status).toBe("dirty");
  expect(result.current.lists.treatments).toHaveLength(1);

  await act(async () => {
    jest.advanceTimersByTime(DEBOUNCE_MS + 10);
  });
  await settle();

  expect(sections.save).toHaveBeenCalledTimes(1);
  expect(sections.save).toHaveBeenCalledWith("v1", "treatments", 2, [treatment("Nebulisation", "600")]);
  expect(svc.save).not.toHaveBeenCalled(); // text was not touched
  expect(onSectionSaved).toHaveBeenCalledWith("treatments");
  expect(result.current.status).toBe("saved");
});

test("text and list saves share one version chain, text first", async () => {
  const { result } = await setup(draft({ version: 4 }));
  svc.save.mockResolvedValue(draft({ workingDiagnosis: "x", version: 5, updatedAt: "2026-12-05T11:00:00" }));
  sections.save.mockResolvedValue({ version: 6, items: [] } as any);

  act(() => {
    result.current.setList("investigations", [{ test: "FBC", notes: "" }]);
    result.current.setField("workingDiagnosis", "x");
  });
  await act(async () => {
    await result.current.flush();
  });

  expect(svc.save).toHaveBeenCalledWith("v1", { version: 4, workingDiagnosis: "x" });
  expect(sections.save).toHaveBeenCalledWith("v1", "investigations", 5, [{ test: "FBC", notes: "" }]); // continues from 5

  // and the next save continues from the list's version
  svc.save.mockResolvedValueOnce(draft({ version: 7, updatedAt: "2026-12-05T11:01:00" }));
  act(() => result.current.setField("adviceToPatient", "rest"));
  await act(async () => {
    await result.current.flush();
  });
  expect(svc.save).toHaveBeenLastCalledWith("v1", { version: 6, adviceToPatient: "rest" });
});

test("a failed list save keeps the rows, shows an error and the retry saves them", async () => {
  const { result } = await setup(draft({ version: 1 }));
  sections.save.mockRejectedValueOnce({ response: { status: 500 } });

  act(() => result.current.setList("outsidePrescription", [{ drug: "Cetirizine", dose: "", frequency: "", days: "5", notes: "" }]));
  let ok = true;
  await act(async () => {
    ok = await result.current.flush();
  });

  expect(ok).toBe(false);
  expect(result.current.status).toBe("error");
  expect(result.current.lists.outsidePrescription).toHaveLength(1); // rows are still there
  expect(result.current.hasUnsavedChanges).toBe(true);

  sections.save.mockResolvedValueOnce({ version: 2, items: [] } as any);
  await act(async () => {
    ok = await result.current.flush();
  });
  expect(ok).toBe(true);
  expect(result.current.status).toBe("saved");
  expect(sections.save).toHaveBeenLastCalledWith("v1", "outsidePrescription", 1, expect.any(Array));
});

test("409 on a list save adopts the server version and saves the list again, keeping the rows", async () => {
  const { result } = await setup(draft({ version: 1 }));
  sections.save
    .mockRejectedValueOnce({ response: { status: 409, data: draft({ version: 6, workingDiagnosis: "other window" }) } })
    .mockResolvedValueOnce({ version: 7, items: [] } as any);

  act(() => result.current.setList("investigations", [{ test: "CRP", notes: "" }]));
  await act(async () => {
    await result.current.flush();
  });

  expect(sections.save).toHaveBeenNthCalledWith(2, "v1", "investigations", 6, [{ test: "CRP", notes: "" }]);
  expect(result.current.lists.investigations).toEqual([{ test: "CRP", notes: "" }]);
  expect(result.current.values.workingDiagnosis).toBe("other window"); // text we did not edit refreshed
  expect(result.current.notice).toMatch(/another window/i);
  expect(result.current.status).toBe("saved");
});

test("editing a list while a save is running saves the newer rows afterwards", async () => {
  const { result } = await setup(draft({ version: 0 }));
  let release: (v: any) => void = () => undefined;
  sections.save
    .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))
    .mockResolvedValueOnce({ version: 2, items: [] } as any);

  act(() => result.current.setList("treatments", [treatment("A")]));
  await act(async () => {
    jest.advanceTimersByTime(DEBOUNCE_MS + 10);
  });
  expect(result.current.status).toBe("saving");

  act(() => result.current.setList("treatments", [treatment("A"), treatment("B")])); // typed during the save
  await act(async () => {
    release({ version: 1, items: [] });
  });
  await settle();
  await act(async () => {
    jest.advanceTimersByTime(DEBOUNCE_MS + 10);
  });
  await settle();

  expect(sections.save).toHaveBeenCalledTimes(2);
  expect(sections.save).toHaveBeenLastCalledWith("v1", "treatments", 1, [treatment("A"), treatment("B")]);
  expect(result.current.status).toBe("saved");
});
