import { render, screen, fireEvent, within } from "@testing-library/react";
import BillingSection, { getBillingState } from "./BillingSection";
import { Bill } from "../types";

const baseBill = (over: Partial<Bill> = {}): Bill =>
  ({
    id: "b1",
    visitId: "v1",
    patientId: "p1",
    doctorFee: 1000,
    doctorDiscountPct: null,
    doctorFeeFinal: 1000,
    medicineTotal: 500,
    pharmacyDiscountPct: null,
    medicineTotalFinal: 500,
    treatmentTotal: 0,
    treatmentTotalFinal: 0,
    grandTotal: 1500,
    status: "DUE",
    createdAt: "2026-12-05T12:00:00",
    updatedAt: "2026-12-05T12:00:00",
    lineItems: [],
    calculatedAt: null,
    isStale: false,
    ...over,
  }) as Bill;

const noDiscounts = { doctor: 0, treatment: 0, pharmacy: 0 };

function setup(props: Partial<React.ComponentProps<typeof BillingSection>> = {}) {
  const handlers = {
    onCalculate: jest.fn(),
    onReviewPrescription: jest.fn(),
    onDiscountChange: jest.fn(),
  };
  render(
    <BillingSection
      bill={baseBill()}
      prescriptionItemCount={3}
      medicineCost={171}
      treatmentCharges={0}
      discounts={noDiscounts}
      canEditDiscounts
      isCalculating={false}
      {...handlers}
      {...props}
    />
  );
  return handlers;
}

describe("billing state comes from the server bill", () => {
  test("no bill or no calculatedAt means not calculated", () => {
    expect(getBillingState(null)).toBe("not-calculated");
    expect(getBillingState(baseBill({ calculatedAt: null }))).toBe("not-calculated");
  });

  test("calculated and not stale", () => {
    expect(getBillingState(baseBill({ calculatedAt: "2026-12-05T22:15:00", isStale: false }))).toBe("calculated");
  });

  test("calculated but stale", () => {
    expect(getBillingState(baseBill({ calculatedAt: "2026-12-05T22:15:00", isStale: true }))).toBe("stale");
  });
});

describe("not calculated", () => {
  test("shows the item count, medicine cost and both buttons", () => {
    setup();

    expect(screen.getByText("Bill not calculated yet")).toBeInTheDocument();
    expect(screen.getByText("Prescription 3 items")).toBeInTheDocument();
    expect(screen.getByText("Medicine cost LKR 171.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /review prescription/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm prescription & calculate bill/i })).toBeInTheDocument();
  });

  test("also shows the treatment charges when there are priced treatments", () => {
    setup({ treatmentCharges: 600 });
    expect(screen.getByText("Treatments LKR 600.00")).toBeInTheDocument();
  });

  test("hides the treatments line when there is no charge", () => {
    setup({ treatmentCharges: 0 });
    expect(screen.queryByText(/^Treatments LKR/)).not.toBeInTheDocument();
  });

  test("Review prescription and Calculate call their handlers", () => {
    const h = setup();
    fireEvent.click(screen.getByRole("button", { name: /review prescription/i }));
    fireEvent.click(screen.getByRole("button", { name: /confirm prescription & calculate bill/i }));
    expect(h.onReviewPrescription).toHaveBeenCalledTimes(1);
    expect(h.onCalculate).toHaveBeenCalledTimes(1);
  });

  test("calculation is allowed with no prescription items (doctor fee only)", () => {
    setup({ prescriptionItemCount: 0, medicineCost: 0 });
    expect(screen.getByText("Prescription 0 items")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /confirm prescription & calculate bill/i })).toBeEnabled();
  });

  test("shows a single item as singular", () => {
    setup({ prescriptionItemCount: 1 });
    expect(screen.getByText("Prescription 1 item")).toBeInTheDocument();
  });

  test("the calculate button is disabled while calculating", () => {
    setup({ isCalculating: true });
    expect(screen.getByRole("button", { name: /calculating/i })).toBeDisabled();
  });
});

describe("calculated", () => {
  const calculated = (over: Partial<Bill> = {}) => baseBill({ calculatedAt: "2026-12-05T22:15:00", isStale: false, ...over });

  test("shows Doctor and Pharmacy panels, the badge, and no Treatments panel without a charge", () => {
    setup({ bill: calculated() });

    expect(screen.getByTestId("billing-panel-doctor")).toBeInTheDocument();
    expect(screen.getByTestId("billing-panel-pharmacy")).toBeInTheDocument();
    expect(screen.queryByTestId("billing-panel-treatment")).not.toBeInTheDocument();
    expect(screen.getByText("Calculated 22:15")).toBeInTheDocument();
    expect(screen.getByTestId("billing-total")).toHaveTextContent("Total Bill Amount");
  });

  test("shows the Treatments panel only when there is a treatments charge", () => {
    setup({ bill: calculated({ treatmentTotal: 600 }) });
    expect(screen.getByTestId("billing-panel-treatment")).toBeInTheDocument();
  });

  test("the doctor fee is read-only text", () => {
    setup({ bill: calculated() });
    const fee = within(screen.getByTestId("billing-panel-doctor")).getByLabelText("Doctor fee") as HTMLInputElement;
    expect(fee.readOnly).toBe(true);
    expect(fee.value).toBe("LKR 1,000.00");
  });

  test("net totals match the spec example: 1000@10%, 600@0%, 500@20% = 1900, saved 200", () => {
    setup({
      bill: calculated({ treatmentTotal: 600 }),
      discounts: { doctor: 10, treatment: 0, pharmacy: 20 },
    });

    expect(within(screen.getByTestId("billing-panel-doctor")).getByText("Net LKR 900.00")).toBeInTheDocument();
    expect(within(screen.getByTestId("billing-panel-treatment")).getByText("Net LKR 600.00")).toBeInTheDocument();
    expect(within(screen.getByTestId("billing-panel-pharmacy")).getByText("Net LKR 400.00")).toBeInTheDocument();

    const total = screen.getByTestId("billing-total");
    expect(total).toHaveTextContent("LKR 1,900.00");
    expect(total).toHaveTextContent("Doctor LKR 900.00");
    expect(total).toHaveTextContent("Treatments LKR 600.00");
    expect(total).toHaveTextContent("Pharmacy LKR 400.00");
    expect(total).toHaveTextContent("You save LKR 200.00");
  });

  test("a quick pick sets that panel's discount", () => {
    const h = setup({ bill: calculated() });
    const pharmacy = screen.getByTestId("billing-panel-pharmacy");
    fireEvent.click(within(pharmacy).getByRole("button", { name: "10%" }));
    expect(h.onDiscountChange).toHaveBeenCalledWith("pharmacy", 10);
  });

  test("offers the 0 / 5 / 10 / 25 / 50 quick picks on every panel", () => {
    setup({ bill: calculated({ treatmentTotal: 100 }) });
    ["doctor", "treatment", "pharmacy"].forEach((panel) => {
      const group = within(screen.getByTestId(`billing-panel-${panel}`));
      ["0%", "5%", "10%", "25%", "50%"].forEach((q) => expect(group.getByRole("button", { name: q })).toBeInTheDocument());
    });
  });

  test("an out-of-range discount is clamped to 100 and an error is shown", () => {
    const h = setup({ bill: calculated() });
    const input = screen.getByLabelText("Doctor discount percent");
    fireEvent.change(input, { target: { value: "150" } });

    expect(h.onDiscountChange).toHaveBeenLastCalledWith("doctor", 100);
    expect(screen.getByText(/between 0 and 100/i)).toBeInTheDocument();
  });

  test("without the discounts permission the fields and quick picks are read-only", () => {
    setup({ bill: calculated(), canEditDiscounts: false });
    const doctor = within(screen.getByTestId("billing-panel-doctor"));
    expect(doctor.getByLabelText("Doctor discount percent")).toBeDisabled();
    expect(doctor.getByRole("button", { name: "10%" })).toBeDisabled();
    expect(screen.getAllByText(/do not have permission/i).length).toBeGreaterThan(0);
  });

  test("no stale warning when the bill is current", () => {
    setup({ bill: calculated() });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    // and the total is not struck through
    expect(getComputedStyle(screen.getByLabelText("Total bill amount")).textDecoration).not.toContain("line-through");
  });
});

describe("needs recalculation", () => {
  const stale = (over: Partial<Bill> = {}) => baseBill({ calculatedAt: "2026-12-05T22:15:00", isStale: true, ...over });

  test("shows the warning strip with Recalculate, and strikes the old total through", () => {
    const h = setup({ bill: stale() });

    expect(screen.getByRole("alert")).toHaveTextContent(/changed after this bill was calculated/i);
    fireEvent.click(screen.getByRole("button", { name: "Recalculate" }));
    expect(h.onCalculate).toHaveBeenCalledTimes(1);

    const total = screen.getByLabelText("Previous total, outdated");
    expect(getComputedStyle(total).textDecoration).toContain("line-through");
    expect(screen.getByText(/Calculated 22:15 \(outdated\)/)).toBeInTheDocument();
  });

  test("the Recalculate button is disabled while calculating", () => {
    setup({ bill: stale(), isCalculating: true });
    expect(screen.getByRole("button", { name: /calculating/i })).toBeDisabled();
  });
});
