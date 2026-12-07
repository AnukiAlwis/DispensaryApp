import { render, screen, fireEvent, within } from "@testing-library/react";
import VisitHistoryTimeline from "./VisitHistoryTimeline";
import { patientService } from "../../../patients/services/patientService";
import { VisitHistoryItem } from "../../../patients/types";

jest.mock("../../../patients/services/patientService", () => ({
  patientService: { getVisitHistory: jest.fn() },
}));

const api = patientService as jest.Mocked<typeof patientService>;
const ID = "bbb753b8-0fba-456e-84ba-566c8458d83c";

const visit = (over: Partial<VisitHistoryItem> & { id: string }): VisitHistoryItem => ({
  visitId: over.id,
  visitTime: "2026-08-12T10:00:00",
  doctorName: "Dr. John Doe",
  workingDiagnosis: "Acute gastritis",
  clinicalDetail: { workingDiagnosis: "Acute gastritis", investigations: [], treatments: [], outsidePrescription: [] },
  prescription: [],
  notes: [],
  ...over,
});

const page = (items: VisitHistoryItem[], total = items.length) => ({ items, total, page: 0, size: 20 });

const render3 = async () => {
  api.getVisitHistory.mockResolvedValue(
    page([
      visit({ id: "v3", visitTime: "2026-08-12T10:00:00" }),
      visit({ id: "v2", visitTime: "2026-03-03T09:30:00", doctorName: "Dr. Jane Perera", workingDiagnosis: null, clinicalDetail: { investigations: [], treatments: [], outsidePrescription: [] } }),
      visit({ id: "v1", visitTime: "2025-11-18T16:00:00" }),
    ])
  );
  render(<VisitHistoryTimeline patientId={ID} />);
  await screen.findAllByTestId("visit-item");
};

const headerOf = (name: RegExp | string) => screen.getByRole("button", { name });

beforeEach(() => jest.resetAllMocks());

describe("VisitHistoryTimeline", () => {
  test("lists the visits newest first with the count in the header", async () => {
    await render3();

    const items = screen.getAllByTestId("visit-item");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("12 Aug 2026");
    expect(items[1]).toHaveTextContent("03 Mar 2026");
    expect(items[2]).toHaveTextContent("18 Nov 2025");
    expect(screen.getByText("3 visits")).toBeInTheDocument();
  });

  test("the collapsed line shows the doctor and the diagnosis, or the doctor only without a diagnosis", async () => {
    await render3();

    expect(headerOf(/12 Aug 2026/)).toHaveTextContent("Dr. John Doe · Acute gastritis");
    expect(headerOf(/03 Mar 2026/)).toHaveTextContent("Dr. Jane Perera");
    expect(headerOf(/03 Mar 2026/).textContent).not.toContain("·");
  });

  test("the latest visit is expanded on load and the others are collapsed", async () => {
    await render3();

    expect(headerOf(/12 Aug 2026/)).toHaveAttribute("aria-expanded", "true");
    expect(headerOf(/03 Mar 2026/)).toHaveAttribute("aria-expanded", "false");
    expect(headerOf(/18 Nov 2025/)).toHaveAttribute("aria-expanded", "false");
    expect(screen.getAllByTestId("visit-detail")).toHaveLength(1);
  });

  test("opening another visit does not collapse the latest one, and each toggles on its own", async () => {
    await render3();

    fireEvent.click(headerOf(/03 Mar 2026/));
    expect(headerOf(/03 Mar 2026/)).toHaveAttribute("aria-expanded", "true");
    expect(headerOf(/12 Aug 2026/)).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByTestId("visit-detail")).toHaveLength(2);

    fireEvent.click(headerOf(/12 Aug 2026/));
    expect(headerOf(/12 Aug 2026/)).toHaveAttribute("aria-expanded", "false");
    expect(headerOf(/03 Mar 2026/)).toHaveAttribute("aria-expanded", "true");
  });

  test("each header is a real button that exposes its expanded state", async () => {
    await render3();
    screen.getAllByTestId("visit-item").forEach((item) => {
      const button = within(item).getByRole("button");
      expect(["true", "false"]).toContain(button.getAttribute("aria-expanded"));
      expect(button).toHaveAttribute("aria-controls");
    });
  });

  test("expanding shows the diagnosis, investigations, prescription and notes", async () => {
    api.getVisitHistory.mockResolvedValue(
      page([
        visit({
          id: "v1",
          clinicalDetail: {
            presentingComplaint: "Abdominal pain",
            examinationFindings: "Tender epigastrium",
            workingDiagnosis: "Acute gastritis",
            adviceToPatient: "Avoid spicy food",
            investigations: [{ test: "FBC", notes: "fasting" }],
            treatments: [{ name: "Nebulisation", notes: "salbutamol" }],
            outsidePrescription: [{ drug: "Cetirizine 10 mg", dose: "1 tab", frequency: "Nocte", days: 5 }],
          },
          prescription: [{ drug: "Panadol 500", dose: "1 tablet", frequency: "After meals", days: 5 }],
          notes: ["Review in 2 weeks"],
        }),
      ])
    );
    render(<VisitHistoryTimeline patientId={ID} />);

    const detail = await screen.findByTestId("visit-detail");
    expect(detail).toHaveTextContent("Presenting complaint: Abdominal pain");
    expect(detail).toHaveTextContent("Working diagnosis: Acute gastritis");
    expect(detail).toHaveTextContent("FBC — fasting");
    expect(detail).toHaveTextContent("Nebulisation — salbutamol");
    expect(detail).toHaveTextContent("Avoid spicy food");
    expect(detail).toHaveTextContent("Panadol 500 · 1 tablet · After meals · 5 days");
    expect(detail).toHaveTextContent("Cetirizine 10 mg · 1 tab · Nocte · 5 days");
    expect(detail).toHaveTextContent("Review in 2 weeks");
  });

  test("a section with no data is not shown for that visit", async () => {
    api.getVisitHistory.mockResolvedValue(
      page([
        visit({
          id: "v1",
          clinicalDetail: { workingDiagnosis: "Flu", investigations: [], treatments: [], outsidePrescription: [] },
          prescription: [{ drug: "Panadol", dose: "1", frequency: "tds", days: 1 }],
          notes: [],
        }),
      ])
    );
    render(<VisitHistoryTimeline patientId={ID} />);

    const detail = await screen.findByTestId("visit-detail");
    expect(detail).toHaveTextContent("Preliminary Diagnosis");
    expect(detail).toHaveTextContent("Prescription");
    expect(detail).toHaveTextContent("Panadol · 1 · tds · 1 day"); // singular
    expect(detail).not.toHaveTextContent("Investigations");
    expect(detail).not.toHaveTextContent("Treatments");
    expect(detail).not.toHaveTextContent("Notes");
    expect(detail).not.toHaveTextContent("Outside prescription");
  });

  test("treatments in history never show a fee", async () => {
    api.getVisitHistory.mockResolvedValue(
      page([
        visit({
          id: "v1",
          clinicalDetail: { workingDiagnosis: "Asthma", investigations: [], treatments: [{ name: "Nebulisation", notes: "salbutamol" }], outsidePrescription: [] },
        }),
      ])
    );
    render(<VisitHistoryTimeline patientId={ID} />);
    const detail = await screen.findByTestId("visit-detail");
    expect(detail.textContent).not.toMatch(/LKR|fee|\d+\.\d{2}/i);
  });

  test("with no previous visits it says so and shows no list items", async () => {
    api.getVisitHistory.mockResolvedValue(page([]));
    render(<VisitHistoryTimeline patientId={ID} />);

    expect(await screen.findByText("No previous visits")).toBeInTheDocument();
    expect(screen.queryAllByTestId("visit-item")).toHaveLength(0);
    expect(screen.getByText("0 visits")).toBeInTheDocument();
  });

  test("a single visit reads '1 visit'", async () => {
    api.getVisitHistory.mockResolvedValue(page([visit({ id: "v1" })]));
    render(<VisitHistoryTimeline patientId={ID} />);
    expect(await screen.findByText("1 visit")).toBeInTheDocument();
  });

  test("'Load more' adds the next page without changing what is open", async () => {
    api.getVisitHistory
      .mockResolvedValueOnce(page([visit({ id: "v2", visitTime: "2026-08-12T10:00:00" })], 2))
      .mockResolvedValueOnce({ items: [visit({ id: "v1", visitTime: "2025-01-05T10:00:00" })], total: 2, page: 1, size: 20 });
    render(<VisitHistoryTimeline patientId={ID} />);
    await screen.findByText("12 Aug 2026");

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("05 Jan 2025")).toBeInTheDocument();
    expect(api.getVisitHistory).toHaveBeenLastCalledWith(ID, 1, 20);
    expect(headerOf(/12 Aug 2026/)).toHaveAttribute("aria-expanded", "true"); // latest still open
    expect(headerOf(/05 Jan 2025/)).toHaveAttribute("aria-expanded", "false"); // new one collapsed
  });

  test("shows an error message when the history cannot be loaded", async () => {
    api.getVisitHistory.mockRejectedValue({ response: { data: { error: "Patient not found" } } });
    render(<VisitHistoryTimeline patientId={ID} />);
    expect(await screen.findByText("Patient not found")).toBeInTheDocument();
  });
});
