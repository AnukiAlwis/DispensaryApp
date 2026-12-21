import { useState } from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import DiagnosisTab from "./DiagnosisTab";
import InvestigationsTab from "./InvestigationsTab";
import TreatmentsTab from "./TreatmentsTab";
import OutsidePrescriptionTab from "./OutsidePrescriptionTab";
import { InvestigationItem, OutsidePrescriptionItem, TreatmentItem } from "../../types";

// Suggestion lists are not under test here.
jest.mock("../../../settings/services/clinicalTermService", () => ({
  clinicalTermService: { list: jest.fn().mockResolvedValue([]), add: jest.fn(), addMany: jest.fn(), update: jest.fn(), remove: jest.fn() },
}));

const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

describe("DiagnosisTab", () => {
  const values = { presentingComplaint: "", examinationFindings: "", workingDiagnosis: "" };

  test("shows the three plain text fields and no quick-pick chips", () => {
    render(<DiagnosisTab values={values} onChange={jest.fn()} />);

    expect(screen.getByLabelText("Presenting complaint")).toBeInTheDocument();
    expect(screen.getByLabelText("Examination findings")).toBeInTheDocument();
    expect(screen.getByLabelText("Working diagnosis")).toBeInTheDocument();
    expect(screen.queryByText(/\+ Add/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument(); // no chips, no buttons at all
  });

  test("typing reports the field and value", () => {
    const onChange = jest.fn();
    render(<DiagnosisTab values={values} onChange={onChange} />);

    type(screen.getByLabelText("Working diagnosis"), "Acute pharyngitis");
    expect(onChange).toHaveBeenCalledWith("workingDiagnosis", "Acute pharyngitis");
  });
});

describe("InvestigationsTab", () => {
  function Harness({ initial = [] as InvestigationItem[] }) {
    const [items, setItems] = useState(initial);
    return <InvestigationsTab items={items} onChange={setItems} />;
  }

  test("empty state and no quick-pick chips", () => {
    render(<Harness />);
    expect(screen.getByText(/no investigations added yet/i)).toBeInTheDocument();
    expect(screen.queryByText("FBC")).not.toBeInTheDocument();
  });

  test("adds a typed test with notes, then clears the form", () => {
    render(<Harness />);
    type(screen.getByLabelText("Test"), "Throat swab");
    type(screen.getByLabelText("Notes"), "culture");
    fireEvent.click(screen.getByRole("button", { name: /add test/i }));

    const table = screen.getByRole("table", { name: "Investigations" });
    expect(within(table).getByDisplayValue("Throat swab")).toBeInTheDocument();
    expect(within(table).getByDisplayValue("culture")).toBeInTheDocument();
    expect((screen.getAllByLabelText("Test")[0] as HTMLInputElement).value).toBe(""); // form reset
    expect(screen.queryByText(/no investigations added yet/i)).not.toBeInTheDocument();
  });

  test("cannot add a blank test", () => {
    render(<Harness />);
    expect(screen.getByRole("button", { name: /add test/i })).toBeDisabled();
    type(screen.getByLabelText("Test"), "   ");
    expect(screen.getByRole("button", { name: /add test/i })).toBeDisabled();
  });

  test("a duplicate name is flagged but can still be added", () => {
    render(<Harness initial={[{ test: "FBC", notes: "" }]} />);
    const addForm = screen.getAllByLabelText("Test")[0];
    type(addForm, "fbc");

    expect(screen.getByText(/already in the list/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add test/i })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: /add test/i }));
    expect(within(screen.getByRole("table", { name: "Investigations" })).getAllByRole("row")).toHaveLength(2);
    expect(screen.getAllByText(/duplicate test name/i)).toHaveLength(2); // both rows are marked
  });

  test("rows can be edited and removed", () => {
    render(<Harness initial={[{ test: "FBC", notes: "" }, { test: "CRP", notes: "" }]} />);
    const table = screen.getByRole("table", { name: "Investigations" });

    type(within(table).getByDisplayValue("FBC"), "Full blood count");
    expect(within(table).getByDisplayValue("Full blood count")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove CRP" }));
    expect(within(table).queryByDisplayValue("CRP")).not.toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(1);
  });
});

describe("TreatmentsTab", () => {
  function Harness({ initial = [] as TreatmentItem[], onItems = jest.fn(), onAdvice = jest.fn() }) {
    const [items, setItems] = useState(initial);
    return (
      <TreatmentsTab
        items={items}
        onChange={(next) => {
          onItems(next);
          setItems(next);
        }}
        advice=""
        onAdviceChange={onAdvice}
      />
    );
  }

  const addForm = () => ({
    name: screen.getByLabelText("Treatment"),
    fee: screen.getByLabelText("Fee (optional)"),
    add: screen.getByRole("button", { name: /add treatment/i }),
  });

  test("a treatment without a fee is added with no charge and shows no total", () => {
    const onItems = jest.fn();
    render(<Harness onItems={onItems} />);
    type(addForm().name, "Wound dressing");
    fireEvent.click(addForm().add);

    expect(onItems).toHaveBeenLastCalledWith([{ name: "Wound dressing", notes: "", fee: "" }]);
    expect(screen.queryByText(/treatments total/i)).not.toBeInTheDocument();
  });

  test("priced treatments show a running total that ignores free ones", () => {
    render(<Harness initial={[{ name: "A", notes: "", fee: "600" }, { name: "B", notes: "", fee: "250.50" }, { name: "C", notes: "", fee: "" }]} />);
    expect(screen.getByText("Treatments total LKR 850.50")).toBeInTheDocument();
  });

  test("a negative fee is rejected with a message and the treatment cannot be added", () => {
    render(<Harness />);
    type(addForm().name, "Nebulisation");
    type(addForm().fee, "-50");

    expect(screen.getByText(/fee cannot be negative/i)).toBeInTheDocument();
    expect(addForm().add).toBeDisabled();
  });

  test("a fee with three decimals is rejected in the add form", () => {
    render(<Harness />);
    type(addForm().name, "Nebulisation");
    type(addForm().fee, "100.555");

    expect(screen.getByText(/2 decimal places/i)).toBeInTheDocument();
    expect(addForm().add).toBeDisabled();
  });

  test("zero is accepted and means no charge", () => {
    render(<Harness />);
    type(addForm().name, "Review");
    type(addForm().fee, "0");
    expect(addForm().add).toBeEnabled();
    fireEvent.click(addForm().add);
    expect(screen.queryByText(/treatments total/i)).not.toBeInTheDocument();
  });

  test("a row's fee box only accepts a valid amount: no minus sign, no third decimal", () => {
    const onItems = jest.fn();
    render(<Harness initial={[{ name: "A", notes: "", fee: "100" }]} onItems={onItems} />);
    const fee = screen.getByLabelText("Fee for A") as HTMLInputElement;

    type(fee, "-5");
    type(fee, "100.555");
    expect(onItems).not.toHaveBeenCalled();
    expect(fee.value).toBe("100");

    type(fee, "100.55");
    expect(onItems).toHaveBeenLastCalledWith([{ name: "A", notes: "", fee: "100.55" }]);
  });

  test("a treatment can be removed and the total follows", () => {
    render(<Harness initial={[{ name: "A", notes: "", fee: "600" }, { name: "B", notes: "", fee: "100" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove A" }));
    expect(screen.getByText("Treatments total LKR 100.00")).toBeInTheDocument();
  });

  test("advice to patient is a plain box that reports its text", () => {
    const onAdvice = jest.fn();
    render(<Harness onAdvice={onAdvice} />);
    type(screen.getByLabelText("Advice to patient"), "Avoid spicy food. Review in 2 weeks.");
    expect(onAdvice).toHaveBeenCalledWith("Avoid spicy food. Review in 2 weeks.");
    expect(screen.getByText(/not billed/i)).toBeInTheDocument();
  });
});

describe("OutsidePrescriptionTab", () => {
  function Harness({ initial = [] as OutsidePrescriptionItem[] }) {
    const [items, setItems] = useState(initial);
    return <OutsidePrescriptionTab items={items} onChange={setItems} />;
  }

  test("adds a free-text drug that is not in stock", () => {
    render(<Harness />);
    type(screen.getByLabelText("Drug"), "Cetirizine 10 mg");
    type(screen.getByLabelText("Dose"), "1 tab");
    type(screen.getByLabelText("Frequency"), "Nocte");
    type(screen.getByLabelText("Days"), "5");
    fireEvent.click(screen.getByRole("button", { name: /add drug/i }));

    const table = screen.getByRole("table", { name: "Outside prescription" });
    expect(within(table).getByDisplayValue("Cetirizine 10 mg")).toBeInTheDocument();
    expect(within(table).getByDisplayValue("5")).toBeInTheDocument();
  });

  test("frequency dropdown lists codes with their meaning; only the code stays in the field", () => {
    render(<Harness />);
    const freq = screen.getByLabelText("Frequency");
    fireEvent.mouseDown(freq);
    type(freq, "three");
    const option = screen.getByRole("option", { name: /TDS/ });
    expect(option).toHaveTextContent("Three times daily");

    fireEvent.click(option);
    expect((freq as HTMLInputElement).value).toBe("TDS");
    expect(screen.queryByText("Three times daily")).not.toBeInTheDocument();
  });

  test("states that the drugs are not billed and use no stock", () => {
    render(<Harness />);
    expect(screen.getByText(/not billed and do not use pharmacy stock/i)).toBeInTheDocument();
    expect(screen.getByText(/no outside prescription items yet/i)).toBeInTheDocument();
  });

  test("days accept digits only", () => {
    render(<Harness />);
    const days = screen.getByLabelText("Days") as HTMLInputElement;
    type(days, "abc");
    expect(days.value).toBe("");
    type(days, "7");
    expect(days.value).toBe("7");
  });

  test("a drug can be edited and removed", () => {
    render(<Harness initial={[{ drug: "Cetirizine", dose: "", frequency: "", days: "", notes: "" }]} />);
    const table = screen.getByRole("table", { name: "Outside prescription" });
    type(within(table).getByDisplayValue("Cetirizine"), "Loratadine");
    expect(within(table).getByDisplayValue("Loratadine")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove Loratadine" }));
    expect(screen.getByText(/no outside prescription items yet/i)).toBeInTheDocument();
  });
});
