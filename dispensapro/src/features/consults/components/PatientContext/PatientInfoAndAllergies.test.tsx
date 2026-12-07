import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import AllergyCell from "./AllergyCell";
import PatientInfoCard from "./PatientInfoCard";
import { patientService } from "../../../patients/services/patientService";
import { Patient } from "../../../patients/types";

jest.mock("../../../patients/services/patientService", () => ({
  patientService: { updateSummaries: jest.fn() },
}));

const api = patientService as jest.Mocked<typeof patientService>;

const patient = (over: Partial<Patient> = {}): Patient => ({
  id: "bbb753b8-0fba-456e-84ba-566c8458d83c",
  firstName: "Anuki",
  lastName: "Alwis",
  dob: "2004-01-01",
  age: "22 yrs",
  gender: "Female",
  contact: "0777926565",
  address: "",
  allergyStatus: "NOT_ASKED",
  visitsCount: 0,
  lastVisitAt: null,
  ...over,
});

beforeEach(() => jest.resetAllMocks());

describe("AllergyCell states", () => {
  test("not yet asked: an amber 'Not yet asked' chip with a Record action, never 'no known allergies'", () => {
    render(<AllergyCell patient={patient()} canEdit onPatientChange={jest.fn()} />);

    expect(screen.getByText("Not yet asked")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record" })).toBeInTheDocument();
    expect(screen.queryByText(/no known allergies/i)).not.toBeInTheDocument();
    expect(screen.queryAllByTestId("allergy-badge")).toHaveLength(0);
  });

  test("an older record with no stored status reads as not yet asked", () => {
    render(<AllergyCell patient={patient({ allergyStatus: undefined, allergies: null })} canEdit onPatientChange={jest.fn()} />);
    expect(screen.getByText("Not yet asked")).toBeInTheDocument();
    expect(screen.queryByText(/no known allergies/i)).not.toBeInTheDocument();
  });

  test("an empty list with status 'not asked' is still not 'no known allergies'", () => {
    render(<AllergyCell patient={patient({ allergyStatus: "NOT_ASKED", allergies: "" })} canEdit onPatientChange={jest.fn()} />);
    expect(screen.queryByText(/no known allergies/i)).not.toBeInTheDocument();
  });

  test("no known allergies: a neutral green chip and no warning badges", () => {
    render(<AllergyCell patient={patient({ allergyStatus: "NONE_KNOWN" })} canEdit onPatientChange={jest.fn()} />);

    expect(screen.getByText("No known allergies")).toBeInTheDocument();
    expect(screen.queryAllByTestId("allergy-badge")).toHaveLength(0);
    expect(screen.queryByText("Not yet asked")).not.toBeInTheDocument();
  });

  test("has allergies: one warning badge per allergy", () => {
    render(<AllergyCell patient={patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin\nSulfa drugs" })} canEdit onPatientChange={jest.fn()} />);

    const badges = screen.getAllByTestId("allergy-badge");
    expect(badges.map((b) => b.textContent)).toEqual(["Penicillin", "Sulfa drugs"]);
    expect(screen.queryByText("Not yet asked")).not.toBeInTheDocument();
    expect(screen.queryByText(/no known allergies/i)).not.toBeInTheDocument();
  });

  test("without edit permission there is no Record action and no edit pencil", () => {
    const { rerender } = render(<AllergyCell patient={patient()} canEdit={false} onPatientChange={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Record" })).not.toBeInTheDocument();

    rerender(<AllergyCell patient={patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Latex" })} canEdit={false} onPatientChange={jest.fn()} />);
    expect(screen.queryByRole("button", { name: "Edit allergies" })).not.toBeInTheDocument();
  });
});

describe("recording allergies from the card", () => {
  test("recording 'has allergies' saves status and list, then shows the badge", async () => {
    const updated = patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin" });
    api.updateSummaries.mockResolvedValue(updated);
    const onPatientChange = jest.fn();
    render(<AllergyCell patient={patient()} canEdit onPatientChange={onPatientChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    fireEvent.click(screen.getByLabelText("Has allergies"));
    fireEvent.change(screen.getByLabelText("Allergies (one per line)"), { target: { value: "Penicillin" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onPatientChange).toHaveBeenCalledWith(updated));
    expect(api.updateSummaries).toHaveBeenCalledWith("bbb753b8-0fba-456e-84ba-566c8458d83c", {
      allergyStatus: "HAS_ALLERGIES",
      allergies: "Penicillin",
    });
  });

  test("Save is disabled for 'has allergies' until at least one allergy is entered", () => {
    render(<AllergyCell patient={patient()} canEdit onPatientChange={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    fireEvent.click(screen.getByLabelText("Has allergies"));

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByText("Add at least one allergy")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Allergies (one per line)"), { target: { value: "   \n  " } });
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Allergies (one per line)"), { target: { value: "Latex" } });
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  test("choosing 'no known allergies' sends the status only, with no list", async () => {
    api.updateSummaries.mockResolvedValue(patient({ allergyStatus: "NONE_KNOWN" }));
    render(<AllergyCell patient={patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Latex" })} canEdit onPatientChange={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit allergies" }));
    fireEvent.click(screen.getByLabelText("No known allergies"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.updateSummaries).toHaveBeenCalled());
    expect(api.updateSummaries).toHaveBeenCalledWith("bbb753b8-0fba-456e-84ba-566c8458d83c", { allergyStatus: "NONE_KNOWN" });
  });

  test("the editor opens with the current state selected and the current list filled in", () => {
    render(<AllergyCell patient={patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin\nLatex" })} canEdit onPatientChange={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit allergies" }));

    expect(screen.getByLabelText("Has allergies")).toBeChecked();
    expect((screen.getByLabelText("Allergies (one per line)") as HTMLTextAreaElement).value).toBe("Penicillin\nLatex");
  });

  test("a failed save shows the server's message and keeps the editor open", async () => {
    api.updateSummaries.mockRejectedValue({ response: { data: { error: "Add at least one allergy, or choose another allergy status" } } });
    render(<AllergyCell patient={patient()} canEdit onPatientChange={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    fireEvent.click(screen.getByLabelText("No known allergies"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(/add at least one allergy, or choose another/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument(); // still open
  });

  test("Cancel closes the editor without saving", () => {
    render(<AllergyCell patient={patient()} canEdit onPatientChange={jest.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(api.updateSummaries).not.toHaveBeenCalled();
  });
});

describe("PatientInfoCard", () => {
  const card = (p: Patient, extra: Partial<React.ComponentProps<typeof PatientInfoCard>> = {}) =>
    render(<PatientInfoCard patient={p} queueNumber={1} bookingTime="2026-12-05T12:34:00" canEditAllergies onPatientChange={jest.fn()} {...extra} />);

  test("header: initials, 'CURRENTLY CONSULTING' with a live dot, the name and the queue pill", () => {
    card(patient({ firstName: "Anuki", lastName: "Alwis" }));

    expect(screen.getByText("AA")).toBeInTheDocument();
    expect(screen.getByText("CURRENTLY CONSULTING")).toBeInTheDocument();
    expect(screen.getByTestId("live-dot")).toBeInTheDocument();
    expect(screen.getByText("Anuki Alwis")).toBeInTheDocument();
    expect(screen.getByText("Queue #1")).toBeInTheDocument();
  });

  test("shows all eight facts", () => {
    card(patient({ visitsCount: 3, lastVisitAt: "2026-08-12T10:00:00" }));

    ["Patient ID", "Age", "Gender", "Phone", "Booking", "Visits", "Last visit", "Allergies"].forEach((label) =>
      expect(screen.getByTestId(`fact-${label.toLowerCase().replace(/\s+/g, "-")}`)).toBeInTheDocument()
    );
    const fact = (id: string) => screen.getByTestId(`fact-${id}`);
    expect(fact("age")).toHaveTextContent("22 yrs");
    expect(fact("gender")).toHaveTextContent("Female");
    expect(fact("phone")).toHaveTextContent("0777926565");
    expect(fact("patient-id")).toHaveTextContent("#bbb753b8");
    expect(fact("booking")).toHaveTextContent("05 Dec 2026, 12:34 PM");
    expect(fact("visits")).toHaveTextContent("3 previous");
    expect(fact("last-visit")).toHaveTextContent("12 Aug 2026");
  });

  test("a first visit shows '0 previous' and no last visit", () => {
    card(patient({ visitsCount: 0, lastVisitAt: null }));
    expect(screen.getByTestId("fact-visits")).toHaveTextContent("0 previous");
    expect(screen.getByTestId("fact-last-visit")).toHaveTextContent("—");
  });

  test("missing values show a dash and the grid keeps all eight cells", () => {
    card(patient({ age: undefined, gender: null, contact: "" }), { bookingTime: null });

    expect(screen.getByTestId("fact-age")).toHaveTextContent("—");
    expect(screen.getByTestId("fact-gender")).toHaveTextContent("—");
    expect(screen.getByTestId("fact-phone")).toHaveTextContent("—");
    expect(screen.getByTestId("fact-booking")).toHaveTextContent("—");
    expect(screen.getAllByTestId(/^fact-/)).toHaveLength(8);
  });

  test("the allergy cell is part of the card and reflects the status", () => {
    card(patient({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin" }));
    expect(within(screen.getByTestId("fact-allergies")).getByText("Penicillin")).toBeInTheDocument();
  });

  test("the facts grid is 4 columns wide and 2 on narrow widths", () => {
    card(patient());
    // MUI turns the responsive value into one CSS rule per breakpoint (inserted through the CSSOM)
    const css = Array.from(document.styleSheets)
      .flatMap((sheet) => Array.from(sheet.cssRules))
      .map((rule) => rule.cssText)
      .join("\n");
    expect(screen.getAllByTestId(/^fact-/)).toHaveLength(8);
    expect(css).toMatch(/repeat\(2, minmax\(0, 1fr\)\)/);
    expect(css).toMatch(/repeat\(4, minmax\(0, 1fr\)\)/);
  });
});
