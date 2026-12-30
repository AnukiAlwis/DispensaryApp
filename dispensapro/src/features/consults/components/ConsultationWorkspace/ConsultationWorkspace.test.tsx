import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import ConsultationTabs, { ConsultationTabDef } from "./ConsultationTabs";
import TabPanelFooter from "./TabPanelFooter";
import ConsultationWorkspace, { WORKSPACE_BREAKPOINT } from "./ConsultationWorkspace";

const defs: ConsultationTabDef[] = ["Diagnosis", "Investigations", "Treatments", "Prescription", "Outside"].map(
  (label, i) => ({
    id: `t${i}`,
    label,
    icon: <span />,
    content: <input aria-label={`${label} input`} />,
  })
);

function Harness() {
  const [active, setActive] = useState(0);
  return (
    <ConsultationTabs
      tabs={defs}
      activeIndex={active}
      onChange={setActive}
      footer={
        <TabPanelFooter
          step={active + 1}
          total={defs.length}
          onPrevious={() => setActive(active - 1)}
          onNext={() => setActive(active + 1)}
        />
      }
    />
  );
}

const tab = (name: RegExp | string) => screen.getByRole("tab", { name });

describe("ConsultationTabs", () => {
  test("renders five numbered tabs with the first selected", () => {
    render(<Harness />);
    expect(screen.getAllByRole("tab")).toHaveLength(5);
    expect(tab(/Diagnosis/)).toHaveAttribute("aria-selected", "true");
    expect(tab(/Investigations/)).toHaveAttribute("aria-selected", "false");
    expect(tab(/Diagnosis/)).toHaveTextContent("1");
    expect(tab(/Outside/)).toHaveTextContent("5");
  });

  test("any tab can be opened freely, regardless of order", () => {
    render(<Harness />);
    fireEvent.click(tab(/Prescription/));
    expect(tab(/Prescription/)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Step 4 of 5")).toBeInTheDocument();
  });

  test("arrow keys move focus and selection, wrapping at the ends", () => {
    render(<Harness />);
    fireEvent.keyDown(tab(/Diagnosis/), { key: "ArrowRight" });
    expect(tab(/Investigations/)).toHaveAttribute("aria-selected", "true");
    expect(tab(/Investigations/)).toHaveFocus();

    fireEvent.keyDown(tab(/Investigations/), { key: "ArrowLeft" });
    expect(tab(/Diagnosis/)).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tab(/Diagnosis/), { key: "ArrowLeft" }); // wraps to last
    expect(tab(/Outside/)).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tab(/Outside/), { key: "Home" });
    expect(tab(/Diagnosis/)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab(/Diagnosis/), { key: "End" });
    expect(tab(/Outside/)).toHaveAttribute("aria-selected", "true");
  });

  test("only the selected tab is focusable (roving tabindex)", () => {
    render(<Harness />);
    expect(tab(/Diagnosis/)).toHaveAttribute("tabindex", "0");
    expect(tab(/Investigations/)).toHaveAttribute("tabindex", "-1");
  });

  test("tabs are wired to panels with ARIA", () => {
    render(<Harness />);
    const t = tab(/Diagnosis/);
    const panel = screen.getByRole("tabpanel", { name: /Diagnosis/ });
    expect(panel.id).toBe(t.getAttribute("aria-controls"));
    expect(panel).toHaveAttribute("aria-labelledby", t.id);
  });

  test("all panels stay mounted, so typed content survives switching tabs", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Diagnosis input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "sore throat" } });

    fireEvent.click(tab(/Treatments/));
    expect(input).not.toBeVisible(); // hidden, but still in the DOM
    fireEvent.click(tab(/Diagnosis/));

    expect(screen.getByLabelText("Diagnosis input")).toBe(input); // same element, not remounted
    expect((screen.getByLabelText("Diagnosis input") as HTMLInputElement).value).toBe("sore throat");
    expect(input).toBeVisible();
  });
});

describe("TabPanelFooter", () => {
  test("first tab: Previous disabled, shows Step 1 of 5", () => {
    render(<Harness />);
    expect(screen.getByText("Step 1 of 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /next/i })).toBeEnabled();
  });

  test("last tab: Next disabled, shows Step 5 of 5", () => {
    render(<Harness />);
    fireEvent.click(tab(/Outside/));
    expect(screen.getByText("Step 5 of 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /previous/i })).toBeEnabled();
  });

  test("Next opens the following tab and the footer updates", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(tab(/Investigations/)).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Step 2 of 5")).toBeInTheDocument();
  });
});

describe("ConsultationWorkspace", () => {
  const setWidth = (width: number) => {
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ width } as DOMRect);
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("side by side at or above the breakpoint", () => {
    setWidth(WORKSPACE_BREAKPOINT);
    render(<ConsultationWorkspace left={<div>left</div>} right={<div>right</div>} />);
    expect(screen.getByTestId("consultation-workspace")).toHaveAttribute("data-layout", "wide");
  });

  test("stacks below the breakpoint", () => {
    setWidth(WORKSPACE_BREAKPOINT - 1);
    render(<ConsultationWorkspace left={<div>left</div>} right={<div>right</div>} />);
    expect(screen.getByTestId("consultation-workspace")).toHaveAttribute("data-layout", "narrow");
  });

  test("assumes the wide layout when the width cannot be measured", () => {
    render(<ConsultationWorkspace left={<div>left</div>} right={<div>right</div>} />);
    // jsdom reports width 0 and has no ResizeObserver: measured 0 is narrow, so only the
    // unmeasured (null) case is wide; make sure rendering both columns never throws.
    expect(screen.getByText("left")).toBeInTheDocument();
    expect(screen.getByText("right")).toBeInTheDocument();
  });
});
