import { render, screen, fireEvent } from "@testing-library/react";
import PatientForm from "./PatientForm";
import { allergyLines, statusOf } from "../utils/allergies";

const filled = { firstName: "Anuki", lastName: "Alwis", dob: "2004-01-01", contact: "0777926565", gender: "Female" as const, address: "" };

const setup = (initialValues: Record<string, unknown> = {}) => {
  const onSubmit = jest.fn();
  render(<PatientForm initialValues={{ ...filled, ...initialValues }} onSubmit={onSubmit} />);
  return onSubmit;
};

const submit = () => fireEvent.click(screen.getByRole("button", { name: "Save Patient" }));

describe("PatientForm allergies", () => {
  test("a new patient starts as 'not yet asked', never as 'no known allergies'", () => {
    setup();
    expect(screen.getByLabelText("Not yet asked")).toBeChecked();
    expect(screen.getByLabelText("No known allergies")).not.toBeChecked();
    expect(screen.queryByLabelText(/Allergies \(one per line\)/)).not.toBeInTheDocument();
  });

  test("an existing patient's saved status and list are shown for editing", () => {
    setup({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin\nLatex" });

    expect(screen.getByLabelText("Has allergies")).toBeChecked();
    expect((screen.getByLabelText(/Allergies \(one per line\)/) as HTMLTextAreaElement).value).toBe("Penicillin\nLatex");
  });

  test("saving with the default sends 'not yet asked' and no list", () => {
    const onSubmit = setup();
    submit();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allergyStatus: "NOT_ASKED", allergies: "" }));
  });

  test("'has allergies' needs at least one allergy before the form can be saved", () => {
    const onSubmit = setup();
    fireEvent.click(screen.getByLabelText("Has allergies"));

    expect(screen.getByRole("button", { name: "Save Patient" })).toBeDisabled();
    expect(screen.getByText("Add at least one allergy")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Allergies \(one per line\)/), { target: { value: "  \n " } });
    expect(screen.getByRole("button", { name: "Save Patient" })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Allergies \(one per line\)/), { target: { value: "Penicillin" } });
    expect(screen.getByRole("button", { name: "Save Patient" })).toBeEnabled();
    submit();
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allergyStatus: "HAS_ALLERGIES", allergies: "Penicillin" }));
  });

  test("'no known allergies' is saved without any list, even if one was typed before switching", () => {
    const onSubmit = setup();
    fireEvent.click(screen.getByLabelText("Has allergies"));
    fireEvent.change(screen.getByLabelText(/Allergies \(one per line\)/), { target: { value: "Penicillin" } });
    fireEvent.click(screen.getByLabelText("No known allergies"));
    submit();

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allergyStatus: "NONE_KNOWN", allergies: "" }));
  });
});

describe("allergy helpers", () => {
  test("allergyLines trims entries and drops blank lines", () => {
    expect(allergyLines("  Penicillin \r\n\r\n Sulfa drugs \n  ")).toEqual(["Penicillin", "Sulfa drugs"]);
    expect(allergyLines("")).toEqual([]);
    expect(allergyLines(null)).toEqual([]);
  });

  test("a missing status means 'not yet asked'", () => {
    expect(statusOf({})).toBe("NOT_ASKED");
    expect(statusOf({ allergyStatus: "NONE_KNOWN" })).toBe("NONE_KNOWN");
  });
});
