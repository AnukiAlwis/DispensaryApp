import { renderHook, act } from "@testing-library/react";
import { useConsultationDraft, DEBOUNCE_MS } from "./useConsultationDraft";
import { consultationDraftService } from "../services/consultationDraftService";
import { ConsultationDraft } from "../types";

jest.mock("../services/consultationDraftService", () => ({
  consultationDraftService: {
    get: jest.fn(),
    save: jest.fn(),
    complete: jest.fn(),
  },
}));

const svc = consultationDraftService as jest.Mocked<typeof consultationDraftService>;

const draft = (over: Partial<ConsultationDraft> = {}): ConsultationDraft => ({
  visitId: "v1",
  clinicalNotes: null,
  presentingComplaint: null,
  examinationFindings: null,
  workingDiagnosis: null,
  adviceToPatient: null,
  doctorDiscountPct: null,
  pharmacyDiscountPct: null,
  status: "ACTIVE",
  version: 0,
  updatedAt: null,
  ...over,
});

// Let pending promise callbacks run
const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

const setup = async (initial: ConsultationDraft = draft()) => {
  svc.get.mockResolvedValue(initial);
  const view = renderHook(() => useConsultationDraft("v1"));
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

test("loads the saved draft", async () => {
  const { result } = await setup(
    draft({ clinicalNotes: "cough", doctorDiscountPct: 10, version: 3, updatedAt: "2026-12-05T10:42:00" })
  );
  expect(result.current.loaded).toBe(true);
  expect(result.current.values.clinicalNotes).toBe("cough");
  expect(result.current.values.doctorDiscountPct).toBe(10);
  expect(result.current.status).toBe("saved");
  expect(result.current.lastSavedAt).not.toBeNull();
});

test("saves only the changed field 1.5 s after typing stops", async () => {
  const { result } = await setup(draft({ version: 2 }));
  svc.save.mockResolvedValue(draft({ clinicalNotes: "sore throat", version: 3, updatedAt: "2026-12-05T10:43:00" }));

  act(() => result.current.setField("clinicalNotes", "sore throat"));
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
  expect(svc.save).toHaveBeenCalledWith("v1", { version: 2, clinicalNotes: "sore throat" });
  expect(result.current.status).toBe("saved");
  expect(result.current.lastSavedAt).not.toBeNull();
});

test("flush saves immediately and uses the incremented version next time", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save
    .mockResolvedValueOnce(draft({ clinicalNotes: "a", version: 1, updatedAt: "2026-12-05T10:00:00" }))
    .mockResolvedValueOnce(draft({ clinicalNotes: "a", workingDiagnosis: "flu", version: 2, updatedAt: "2026-12-05T10:01:00" }));

  act(() => result.current.setField("clinicalNotes", "a"));
  let ok = false;
  await act(async () => {
    ok = await result.current.flush();
  });
  expect(ok).toBe(true);

  act(() => result.current.setField("workingDiagnosis", "flu"));
  await act(async () => {
    await result.current.flush();
  });

  expect(svc.save).toHaveBeenNthCalledWith(1, "v1", { version: 0, clinicalNotes: "a" });
  expect(svc.save).toHaveBeenNthCalledWith(2, "v1", { version: 1, workingDiagnosis: "flu" });
});

test("a failed save keeps the text, shows an error and a manual retry succeeds", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save.mockRejectedValueOnce({ response: { status: 500 } });

  act(() => result.current.setField("clinicalNotes", "keep me"));
  let ok = true;
  await act(async () => {
    ok = await result.current.flush();
  });

  expect(ok).toBe(false);
  expect(result.current.status).toBe("error");
  expect(result.current.values.clinicalNotes).toBe("keep me");
  expect(result.current.hasUnsavedChanges).toBe(true);

  svc.save.mockResolvedValueOnce(draft({ clinicalNotes: "keep me", version: 1, updatedAt: "2026-12-05T10:05:00" }));
  await act(async () => {
    ok = await result.current.flush();
  });

  expect(ok).toBe(true);
  expect(result.current.status).toBe("saved");
  expect(svc.save).toHaveBeenLastCalledWith("v1", { version: 0, clinicalNotes: "keep me" });
});

test("automatically retries a failed save with backoff", async () => {
  const { result } = await setup(draft({ version: 0 }));
  svc.save
    .mockRejectedValueOnce({ response: { status: 503 } })
    .mockResolvedValueOnce(draft({ clinicalNotes: "x", version: 1, updatedAt: "2026-12-05T10:06:00" }));

  act(() => result.current.setField("clinicalNotes", "x"));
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
    clinicalNotes: "server notes",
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
  expect(result.current.values.clinicalNotes).toBe("server notes");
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
});
