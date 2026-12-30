import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import SocialSummaryCard from "./SocialSummaryCard";
import HistorySummaryCard from "./HistorySummaryCard";
import HistoryEditsDialog from "./HistoryEditsDialog";
import { AUTOSAVE_DEBOUNCE_MS } from "../../hooks/useAutosaveText";
import { patientService } from "../../../patients/services/patientService";
import { HistoryEdit, Patient } from "../../../patients/types";

// Suggestion lists are not under test here.
jest.mock("../../../settings/services/clinicalTermService", () => ({
  clinicalTermService: { list: jest.fn().mockResolvedValue([]), add: jest.fn(), addMany: jest.fn(), update: jest.fn(), remove: jest.fn() },
}));

jest.mock("../../../patients/services/patientService", () => ({
  patientService: { updateSummaries: jest.fn(), getHistoryEdits: jest.fn() },
}));

const api = patientService as jest.Mocked<typeof patientService>;
const ID = "bbb753b8-0fba-456e-84ba-566c8458d83c";

const patient = (over: Partial<Patient> = {}): Patient => ({
  id: ID,
  firstName: "Anuki",
  lastName: "Alwis",
  dob: "2004-01-01",
  gender: "Female",
  contact: "0777926565",
  address: "",
  historySummaryVersion: 0,
  historyEditCount: 0,
  ...over,
});

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

beforeEach(() => {
  jest.resetAllMocks();
});

// ====================================================================================== Social Summary

describe("SocialSummaryCard", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("shows the saved text (persists across visits) and the 'Auto-saves' status", () => {
    render(<SocialSummaryCard patient={patient({ socialSummary: "Teacher, lives with family" })} canEdit onPatientChange={jest.fn()} />);

    expect((screen.getByLabelText("Social summary") as HTMLTextAreaElement).value).toBe("Teacher, lives with family");
    expect(screen.getByRole("status")).toHaveTextContent("Auto-saves");
  });

  test("saves 1.5 s after typing stops, with only the social summary", async () => {
    const updated = patient({ socialSummary: "Farmer" });
    api.updateSummaries.mockResolvedValue(updated);
    const onPatientChange = jest.fn();
    render(<SocialSummaryCard patient={patient()} canEdit onPatientChange={onPatientChange} />);

    fireEvent.change(screen.getByLabelText("Social summary"), { target: { value: "Farmer" } });
    expect(screen.getByRole("status")).toHaveTextContent("Unsaved changes");

    await act(async () => {
      jest.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS - 100);
    });
    expect(api.updateSummaries).not.toHaveBeenCalled(); // still debouncing

    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    await settle();

    expect(api.updateSummaries).toHaveBeenCalledTimes(1);
    expect(api.updateSummaries).toHaveBeenCalledWith(ID, { socialSummary: "Farmer" });
    expect(onPatientChange).toHaveBeenCalledWith(updated);
    expect(screen.getByRole("status")).toHaveTextContent("Auto-saves");
  });

  test("keeps typing from being saved on every keystroke (one save for a burst)", async () => {
    api.updateSummaries.mockResolvedValue(patient());
    render(<SocialSummaryCard patient={patient()} canEdit onPatientChange={jest.fn()} />);

    ["F", "Fa", "Far", "Farm"].forEach((v) => fireEvent.change(screen.getByLabelText("Social summary"), { target: { value: v } }));
    await act(async () => {
      jest.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS + 10);
    });
    await settle();

    expect(api.updateSummaries).toHaveBeenCalledTimes(1);
    expect(api.updateSummaries).toHaveBeenCalledWith(ID, { socialSummary: "Farm" });
  });

  test("a failed save keeps the text, shows an error with retry, and retry saves it", async () => {
    api.updateSummaries.mockRejectedValueOnce({ response: { status: 500 } });
    render(<SocialSummaryCard patient={patient()} canEdit onPatientChange={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Social summary"), { target: { value: "Keep me" } });
    await act(async () => {
      jest.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS + 10);
    });
    await settle();

    expect(screen.getByRole("status")).toHaveTextContent("Not saved");
    expect((screen.getByLabelText("Social summary") as HTMLTextAreaElement).value).toBe("Keep me");

    api.updateSummaries.mockResolvedValueOnce(patient({ socialSummary: "Keep me" }));
    fireEvent.click(screen.getByRole("button", { name: "retry" }));
    await settle();

    expect(api.updateSummaries).toHaveBeenCalledTimes(2);
    expect(api.updateSummaries).toHaveBeenLastCalledWith(ID, { socialSummary: "Keep me" });
    expect(screen.getByRole("status")).toHaveTextContent("Auto-saves");
  });

  test("shows who last updated it and when", () => {
    render(
      <SocialSummaryCard
        patient={patient({ socialSummary: "x", summariesUpdatedByName: "Dr. John Doe", summariesUpdatedAt: "2026-08-12T10:00:00" })}
        canEdit
        onPatientChange={jest.fn()}
      />
    );
    expect(screen.getByText("Last updated by Dr. John Doe · 12 Aug 2026")).toBeInTheDocument();
  });

  test("is read-only without edit permission", () => {
    render(<SocialSummaryCard patient={patient({ socialSummary: "x" })} canEdit={false} onPatientChange={jest.fn()} />);
    expect(screen.getByLabelText("Social summary")).toBeDisabled();
  });
});

// ====================================================================================== History Summary

describe("HistorySummaryCard", () => {
  const withHistory = (over: Partial<Patient> = {}) =>
    patient({
      historySummary: "Diabetes mellitus (Type 2) since 2010\nCoronary bypass surgery, 2021",
      historySummaryVersion: 3,
      historyEditCount: 3,
      historyEditedByName: "Dr. John Doe",
      historyEditedAt: "2026-08-12T10:00:00",
      ...over,
    });

  test("lists each line as an item with the editor stamp", () => {
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={jest.fn()} />);

    const list = screen.getByRole("list", { name: "Medical history" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Diabetes mellitus (Type 2) since 2010",
      "Coronary bypass surgery, 2021",
    ]);
    expect(screen.getByText("Last edited by Dr. John Doe · 12 Aug 2026")).toBeInTheDocument();
  });

  test("empty history shows 'No history recorded' with the Edit action", () => {
    render(<HistorySummaryCard patient={patient()} canEdit onPatientChange={jest.fn()} />);
    expect(screen.getByText("No history recorded")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  });

  test("Edit, change, Save: sends the text with the loaded version and returns to the view", async () => {
    const updated = withHistory({ historySummary: "Hypertension", historySummaryVersion: 4 });
    api.updateSummaries.mockResolvedValue(updated);
    const onPatientChange = jest.fn();
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={onPatientChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("History summary"), { target: { value: "Hypertension" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onPatientChange).toHaveBeenCalledWith(updated));
    expect(api.updateSummaries).toHaveBeenCalledWith(ID, { historySummary: "Hypertension", historySummaryVersion: 3 });
    expect(screen.queryByLabelText("History summary")).not.toBeInTheDocument(); // back to view mode
  });

  test("Cancel discards the textarea and restores the original text", () => {
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("History summary"), { target: { value: "something else" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(api.updateSummaries).not.toHaveBeenCalled();
    expect(screen.getByText("Diabetes mellitus (Type 2) since 2010")).toBeInTheDocument();
    expect(screen.queryByText("something else")).not.toBeInTheDocument();
  });

  test("saving without changing the text calls nothing and creates no entry", () => {
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(api.updateSummaries).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("History summary")).not.toBeInTheDocument();
  });

  test("a conflict keeps the doctor's text, names the other editor, and can show the latest version", async () => {
    const latest = withHistory({ historySummary: "Written by Dr. Perera", historySummaryVersion: 5, historyEditedByName: "Dr. Perera", historyEditedAt: "2026-08-12T14:20:00" });
    api.updateSummaries.mockRejectedValue({ response: { status: 409, data: latest } });
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("History summary"), { target: { value: "My unsaved text" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/Dr\. Perera updated this at 02:20 PM while you were editing/)).toBeInTheDocument();
    expect((screen.getByLabelText("History summary") as HTMLTextAreaElement).value).toBe("My unsaved text"); // nothing lost

    fireEvent.click(screen.getByRole("button", { name: "Show latest" }));
    expect(screen.getByTestId("latest-history")).toHaveTextContent("Written by Dr. Perera");
  });

  test("Overwrite saves the doctor's text again against the latest version", async () => {
    const latest = withHistory({ historySummary: "Written by Dr. Perera", historySummaryVersion: 5, historyEditedByName: "Dr. Perera" });
    const finalPatient = withHistory({ historySummary: "My unsaved text", historySummaryVersion: 6 });
    api.updateSummaries
      .mockRejectedValueOnce({ response: { status: 409, data: latest } })
      .mockResolvedValueOnce(finalPatient);
    const onPatientChange = jest.fn();
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={onPatientChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("History summary"), { target: { value: "My unsaved text" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText(/updated this/);

    fireEvent.click(screen.getByRole("button", { name: "Overwrite" }));

    await waitFor(() => expect(onPatientChange).toHaveBeenCalledWith(finalPatient));
    expect(api.updateSummaries).toHaveBeenNthCalledWith(2, ID, { historySummary: "My unsaved text", historySummaryVersion: 5 });
    expect(screen.queryByRole("button", { name: "Overwrite" })).not.toBeInTheDocument();
  });

  test("another kind of failure shows the server message and keeps the textarea", async () => {
    api.updateSummaries.mockRejectedValue({ response: { status: 500, data: { error: "Something went wrong" } } });
    render(<HistorySummaryCard patient={withHistory()} canEdit onPatientChange={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("History summary"), { target: { value: "new" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect((screen.getByLabelText("History summary") as HTMLTextAreaElement).value).toBe("new");
  });

  test("the Edit history button shows the count and is disabled when there are none", () => {
    const { rerender } = render(<HistorySummaryCard patient={withHistory({ historyEditCount: 4 })} canEdit onPatientChange={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Edit history (4)" })).toBeEnabled();

    rerender(<HistorySummaryCard patient={patient({ historyEditCount: 0 })} canEdit onPatientChange={jest.fn()} />);
    expect(screen.getByRole("button", { name: "Edit history (0)" })).toBeDisabled();
  });

  test("without edit permission there is no Edit button but the edit history can still be read", () => {
    render(<HistorySummaryCard patient={withHistory()} canEdit={false} onPatientChange={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Edit history/ })).toBeEnabled();
  });
});

// ====================================================================================== Edit history popup

describe("HistoryEditsDialog", () => {
  const edit = (over: Partial<HistoryEdit>): HistoryEdit => ({
    id: "e" + Math.random(),
    editedByName: "Dr. John Doe",
    editedAt: "2026-08-12T10:00:00",
    previousValue: "",
    newValue: "Hypertension",
    ...over,
  });

  const open = () => render(<HistoryEditsDialog open onClose={jest.fn()} patientId={ID} />);

  test("lists the edits newest first with the editor, date and a +n / −m lines summary", async () => {
    api.getHistoryEdits.mockResolvedValue({
      page: 0,
      size: 20,
      total: 2,
      items: [
        edit({ id: "b", editedByName: "Dr. Jane Perera", editedAt: "2026-08-12T14:20:00", previousValue: "Hypertension", newValue: "Hypertension\nAsthma\nGout" }),
        edit({ id: "a", editedByName: "Dr. John Doe", editedAt: "2026-03-03T09:30:00", previousValue: "", newValue: "Hypertension" }),
      ],
    });
    open();

    const entries = await screen.findAllByTestId("history-edit-entry");
    expect(entries).toHaveLength(2);
    expect(entries[0]).toHaveTextContent("Dr. Jane Perera");
    expect(entries[0]).toHaveTextContent("12 Aug 2026, 02:20 PM");
    expect(entries[0]).toHaveTextContent("+2 / −0 lines");
    expect(entries[1]).toHaveTextContent("Dr. John Doe");
    expect(entries[1]).toHaveTextContent("+1 / −0 lines");
  });

  test("the first entry is labelled 'Created' and the later one is not", async () => {
    api.getHistoryEdits.mockResolvedValue({
      page: 0,
      size: 20,
      total: 2,
      items: [edit({ id: "b", previousValue: "x", newValue: "x\ny" }), edit({ id: "a", previousValue: "", newValue: "x" })],
    });
    open();

    const entries = await screen.findAllByTestId("history-edit-entry");
    expect(within(entries[1]).getByText("Created")).toBeInTheDocument();
    expect(within(entries[0]).queryByText("Created")).not.toBeInTheDocument();
  });

  test("expanding an entry shows added lines and removed lines separately", async () => {
    api.getHistoryEdits.mockResolvedValue({
      page: 0,
      size: 20,
      total: 1,
      items: [edit({ previousValue: "Diabetes since 2010\nAsthma", newValue: "Diabetes since 2008\nAsthma" })],
    });
    open();

    const entry = await screen.findByTestId("history-edit-entry");
    expect(within(entry).queryByTestId("history-diff")).not.toBeInTheDocument();

    fireEvent.click(within(entry).getByRole("button", { name: "Show changes" }));

    const diff = within(entry).getByTestId("history-diff");
    const rows = within(diff)
      .getAllByTestId("diff-line")
      .map((r) => `${r.getAttribute("data-diff")}:${r.textContent?.replace(/^[+−\s]+/, "").replace(/^(Added|Removed): /, "")}`);
    expect(rows).toEqual(["remove:Diabetes since 2010", "add:Diabetes since 2008", "same:Asthma"]);
    expect(within(entry).getByRole("button", { name: "Hide changes" })).toHaveAttribute("aria-expanded", "true");
  });

  test("'Load more' appends the next page", async () => {
    api.getHistoryEdits
      .mockResolvedValueOnce({ page: 0, size: 20, total: 3, items: [edit({ id: "1", editedByName: "Dr. One" }), edit({ id: "2", editedByName: "Dr. Two" })] })
      .mockResolvedValueOnce({ page: 1, size: 20, total: 3, items: [edit({ id: "3", editedByName: "Dr. Three" })] });
    open();

    await screen.findByText("Dr. One");
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Dr. Three")).toBeInTheDocument();
    expect(api.getHistoryEdits).toHaveBeenLastCalledWith(ID, 1, 20);
    expect(screen.getAllByTestId("history-edit-entry")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  test("no 'Load more' when everything is loaded", async () => {
    api.getHistoryEdits.mockResolvedValue({ page: 0, size: 20, total: 1, items: [edit({})] });
    open();
    await screen.findByTestId("history-edit-entry");
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  test("shows a message when nothing was edited yet and an error when loading fails", async () => {
    api.getHistoryEdits.mockResolvedValueOnce({ page: 0, size: 20, total: 0, items: [] });
    const { unmount } = open();
    expect(await screen.findByText(/no edits recorded yet/i)).toBeInTheDocument();
    unmount();

    api.getHistoryEdits.mockRejectedValueOnce({ response: { data: { error: "Patient not found" } } });
    open();
    expect(await screen.findByText("Patient not found")).toBeInTheDocument();
  });

  test("an editor name saved at the time is shown even if the user no longer exists", async () => {
    api.getHistoryEdits.mockResolvedValue({ page: 0, size: 20, total: 1, items: [edit({ editedByName: "Dr. Former Staff" })] });
    open();
    expect(await screen.findByText("Dr. Former Staff")).toBeInTheDocument();
  });
});
