import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import ClinicalTermsSection from "./ClinicalTermsSection";
import { splitTermList } from "./TermDialogs";
import { clinicalTermStore } from "../store/clinicalTermStore";
import { clinicalTermService } from "../services/clinicalTermService";
import { ClinicalTerm } from "../types";

jest.mock("../services/clinicalTermService", () => ({
  clinicalTermService: { list: jest.fn(), add: jest.fn(), addMany: jest.fn(), update: jest.fn(), remove: jest.fn() },
}));
jest.mock("../../../utils/showSnackbar", () => ({ showSnackbar: jest.fn() }));

const service = clinicalTermService as jest.Mocked<typeof clinicalTermService>;

const term = (id: string, word: string, category: "SYMPTOM" | "DISEASE" = "SYMPTOM", by?: string): ClinicalTerm => ({
  id,
  category,
  term: word,
  createdByName: by ?? null,
  createdAt: "2026-11-04T10:00:00",
});

const conflict = (word: string) => ({ response: { status: 409, data: { error: `'${word}' is already in the list` } } });

beforeEach(() => {
  clinicalTermStore.reset();
  jest.clearAllMocks();
  service.list.mockImplementation(async (category) =>
    category === "DISEASE"
      ? [term("d1", "Asthma", "DISEASE")]
      : [term("s1", "Headache", "SYMPTOM", "Dr John Doe"), term("s2", "Fever"), term("s3", "Night sweats")]
  );
});

const table = () => screen.getByRole("table", { name: "Symptoms" });

test("shows both lists with counts, A–Z, with who added each word", async () => {
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  expect(screen.getByRole("tab", { name: /Symptoms\s*3/ })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Diseases\s*1/ })).toBeInTheDocument();
  const rows = within(table()).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
  expect(rows).toEqual(["Fever", "Headache", "Night sweats"]);
  expect(within(table()).getByText("Dr John Doe · 4 Nov 2026")).toBeInTheDocument();
  expect(screen.getByText("Showing 3 of 3 · A–Z")).toBeInTheDocument();
});

test("search filters the list and offers to add a word that is not there", async () => {
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText("Search symptoms"), { target: { value: "head" } });
  expect(within(table()).getAllByRole("row")).toHaveLength(2);

  fireEvent.change(screen.getByLabelText("Search symptoms"), { target: { value: "Pain in heel" } });
  expect(screen.getByText("No symptoms match ‘Pain in heel’")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add ‘Pain in heel’ to Symptoms" }));
  expect(screen.getByRole("dialog", { name: "Add to Symptoms" })).toBeInTheDocument();
  expect(screen.getByLabelText("Word")).toHaveValue("Pain in heel");
});

test("adding a word puts it in the list; a duplicate shows the server's message", async () => {
  service.add.mockResolvedValueOnce(term("s9", "Pain in heel", "SYMPTOM", "Dr John Doe"));
  service.add.mockRejectedValueOnce(conflict("Fever"));
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Add word" }));
  fireEvent.change(screen.getByLabelText("Word"), { target: { value: "Pain in heel" } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  await waitFor(() => expect(within(table()).getByText("Pain in heel")).toBeInTheDocument());
  expect(service.add).toHaveBeenCalledWith("SYMPTOM", "Pain in heel");

  fireEvent.click(screen.getByRole("button", { name: "Add word" }));
  fireEvent.change(screen.getByLabelText("Word"), { target: { value: "fever" } });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(await screen.findByText("'Fever' is already in the list")).toBeInTheDocument();
});

test("editing to a duplicate shows 'Already in the list'; a valid edit is saved", async () => {
  service.update.mockRejectedValueOnce(conflict("Fever"));
  service.update.mockResolvedValueOnce({ ...term("s3", "Night sweats (drenching)"), updatedByName: "Dr John Doe" });
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Edit Night sweats" }));
  const input = screen.getByRole("textbox", { name: "Edit Night sweats" });
  fireEvent.change(input, { target: { value: "Fever" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Already in the list")).toBeInTheDocument();

  fireEvent.change(input, { target: { value: "Night sweats (drenching)" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(within(table()).getByText("Night sweats (drenching)")).toBeInTheDocument());
});

test("pasting a list shows how many were added and skipped", async () => {
  service.addMany.mockResolvedValue({ added: [term("s10", "Cough")], skippedCount: 2, skipped: ["fever"] });
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Paste list" }));
  fireEvent.change(screen.getByLabelText("Separate words with commas or new lines"), {
    target: { value: "Cough, fever,\n\n Headache ,, " },
  });
  expect(screen.getByText("3 words")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add" }));

  expect(await screen.findByText("1 added · 2 skipped")).toBeInTheDocument();
  expect(service.addMany).toHaveBeenCalledWith("SYMPTOM", ["Cough", "fever", "Headache"]);
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(within(table()).getByText("Cough")).toBeInTheDocument());
});

test("deleting asks first, then removes the word", async () => {
  service.remove.mockResolvedValue();
  render(<ClinicalTermsSection />);
  await waitFor(() => expect(table()).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "Delete Night sweats" }));
  const dialog = screen.getByRole("dialog", { name: "Delete ‘Night sweats’?" });
  expect(within(dialog).getByText(/Notes already written are not changed/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

  await waitFor(() => expect(within(table()).queryByText("Night sweats")).not.toBeInTheDocument());
  expect(service.remove).toHaveBeenCalledWith("s3");
});

test("an empty list explains where its words are suggested", async () => {
  service.list.mockResolvedValue([]);
  render(<ClinicalTermsSection />);
  fireEvent.click(screen.getByRole("tab", { name: /Diseases/ }));
  expect(await screen.findByText("No diseases yet")).toBeInTheDocument();
  expect(screen.getByText(/suggested in Working diagnosis and History Summary/)).toBeInTheDocument();
});

test("splitTermList accepts commas and new lines and drops blanks", () => {
  expect(splitTermList("Fever, Cough\r\nNight sweats,\n, ,Headache ")).toEqual(["Fever", "Cough", "Night sweats", "Headache"]);
  expect(splitTermList(" , \n ")).toEqual([]);
});
