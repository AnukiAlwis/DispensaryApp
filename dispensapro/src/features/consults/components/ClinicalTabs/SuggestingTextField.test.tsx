import { ReactNode, useState } from "react";
import { Provider } from "react-redux";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import SuggestingTextField from "./SuggestingTextField";
import { clinicalTermStore } from "../../../settings/store/clinicalTermStore";
import { clinicalTermService } from "../../../settings/services/clinicalTermService";
import { TermCategory } from "../../../settings/types";

jest.mock("../../../settings/services/clinicalTermService", () => ({
  clinicalTermService: { list: jest.fn().mockResolvedValue([]), add: jest.fn(), addMany: jest.fn(), update: jest.fn(), remove: jest.fn() },
}));
jest.mock("../../../../utils/showSnackbar", () => ({ showSnackbar: jest.fn() }));

const service = clinicalTermService as jest.Mocked<typeof clinicalTermService>;

const SYMPTOMS = ["Fainting", "Fatigue", "Facial swelling", "Fever", "Headache"].map((term, i) => ({
  id: String(i),
  category: "SYMPTOM" as TermCategory,
  term,
}));

const withPermissions = (permissions: string[], ui: ReactNode) => {
  const state = { user: { userDetails: { permissions } } };
  const store = { getState: () => state, subscribe: () => () => undefined, dispatch: jest.fn() };
  return <Provider store={store as never}>{ui}</Provider>;
};

function Harness({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <SuggestingTextField
      category="SYMPTOM"
      label="Presenting complaint"
      multiline
      value={value}
      onChange={(e) => setValue(e.target.value)}
    />
  );
}

/** The matched letters are a separate bold span, so find options by their full text. */
const optionWithText = (text: string) => {
  const option = screen.getAllByRole("option").find((o) => o.textContent === text);
  if (!option) throw new Error(`No option "${text}"`);
  return option;
};

const box = () => screen.getByLabelText("Presenting complaint") as HTMLTextAreaElement;

async function typeInto(value: string) {
  const el = box();
  fireEvent.focus(el);
  await waitFor(() => expect(service.list).toHaveBeenCalled());
  await act(async () => undefined);
  fireEvent.change(el, { target: { value } });
}

beforeEach(() => {
  clinicalTermStore.reset();
  jest.clearAllMocks();
  service.list.mockResolvedValue(SYMPTOMS);
});

test("the list opens after two letters of the current entry, with the section label", async () => {
  render(<Harness />);
  await typeInto("Headache, fa");

  const list = screen.getByRole("listbox", { name: "Symptoms" });
  const options = within(list).getAllByRole("option").map((o) => o.textContent);
  expect(options).toEqual(["Facial swelling", "Fainting", "Fatigue"]);
  expect(within(list).getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
  expect(box()).toHaveAttribute("aria-expanded", "true");
});

test("one letter shows nothing", async () => {
  render(<Harness />);
  await typeInto("Headache, f");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("arrow keys and Enter pick a word, replacing only the current entry, and the list closes", async () => {
  render(<Harness />);
  await typeInto("Headache, fa");

  fireEvent.keyDown(box(), { key: "ArrowDown" });
  fireEvent.keyDown(box(), { key: "Enter" });

  expect(box().value).toBe("Headache, Fainting");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("clicking a suggestion picks it", async () => {
  render(<Harness />);
  await typeInto("fat");
  fireEvent.click(optionWithText("Fatigue"));
  expect(box().value).toBe("Fatigue");
});

test("Escape closes the list and keeps the text", async () => {
  render(<Harness />);
  await typeInto("Headache, fa");
  fireEvent.keyDown(box(), { key: "Escape" });
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box().value).toBe("Headache, fa");
});

test("Enter is left alone when the list is closed, so it still adds a line break", async () => {
  render(<Harness />);
  await typeInto("Headache");
  fireEvent.keyDown(box(), { key: "Escape" });
  const notPrevented = fireEvent.keyDown(box(), { key: "Enter" });
  expect(notPrevented).toBe(true);
});

test("free text is kept when nothing matches, and without permission no add option is shown", async () => {
  render(<Harness />);
  await typeInto("Red spots on arms");
  expect(box().value).toBe("Red spots on arms");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("with permission an unknown word can be added from the list", async () => {
  service.add.mockResolvedValue({ id: "99", category: "SYMPTOM", term: "Red spots on arms" });
  render(withPermissions(["CLINICAL_TERMS_MANAGE"], <Harness />));
  await typeInto("Headache, Red spots on arms");

  const add = screen.getByRole("option", { name: /Add ‘Red spots on arms’ to Symptoms/ });
  expect(add).toHaveAttribute("aria-selected", "false"); // not highlighted: Enter must still add a line break
  fireEvent.keyDown(box(), { key: "ArrowDown" });
  expect(add).toHaveAttribute("aria-selected", "true");
  fireEvent.keyDown(box(), { key: "Enter" });

  await waitFor(() => expect(service.add).toHaveBeenCalledWith("SYMPTOM", "Red spots on arms"));
  await waitFor(() => expect(box().value).toBe("Headache, Red spots on arms"));
  expect(clinicalTermStore.get("SYMPTOM").terms.map((t) => t.term)).toContain("Red spots on arms");
});

test("with only the add row showing, Enter still adds a line break", async () => {
  render(withPermissions(["CLINICAL_TERMS_MANAGE"], <Harness />));
  await typeInto("Asthma since childhood");
  expect(screen.getByRole("option", { name: /Add/ })).toBeInTheDocument();
  expect(fireEvent.keyDown(box(), { key: "Enter" })).toBe(true); // not prevented
  expect(service.add).not.toHaveBeenCalled();
});

test("Enter after a fully typed word adds a line break instead of picking it again", async () => {
  render(<Harness />);
  await typeInto("Headache");
  expect(optionWithText("Headache")).toHaveAttribute("aria-selected", "true");
  expect(fireEvent.keyDown(box(), { key: "Enter" })).toBe(true); // not prevented
});

test("two letters never offer to add, even with permission", async () => {
  render(withPermissions(["CLINICAL_TERMS_MANAGE"], <Harness />));
  await typeInto("fa");
  expect(screen.queryByRole("option", { name: /Add/ })).not.toBeInTheDocument();
});

test("no add option for a word already in the list", async () => {
  render(withPermissions(["CLINICAL_TERMS_MANAGE"], <Harness />));
  await typeInto("fever");
  expect(screen.queryByRole("option", { name: /Add/ })).not.toBeInTheDocument();
  expect(optionWithText("Fever")).toBeInTheDocument();
});
