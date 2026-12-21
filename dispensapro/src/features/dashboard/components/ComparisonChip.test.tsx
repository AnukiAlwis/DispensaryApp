import { render, screen } from "@testing-library/react";
import ComparisonChip from "./ComparisonChip";
import { PeriodInfo } from "../types";

const today: PeriodInfo = {
  period: "TODAY", from: "2026-12-21T00:00:00", to: "2026-12-21T11:00:00",
  previousFrom: "2026-12-20T00:00:00", previousTo: "2026-12-20T11:00:00", runsToNow: true, now: "2026-12-21T11:00:00",
};
const month: PeriodInfo = {
  period: "THIS_MONTH", from: "2026-11-01T00:00:00", to: "2026-11-15T11:00:00",
  previousFrom: "2026-10-01T00:00:00", previousTo: "2026-10-15T11:00:00", runsToNow: true, now: "2026-11-15T11:00:00",
};

const chip = (text: string) => screen.getByText(text);

it("up and better is green", () => {
  render(<ComparisonChip comparison={{ change: "UP", percent: 20, difference: 2 }} period={today} better="up" />);
  expect(chip("▲ 20%")).toHaveStyle({ color: "#166534" });
  expect(screen.getByText("vs yesterday by 11:00")).toBeInTheDocument();
});

it("down and worse is red", () => {
  render(<ComparisonChip comparison={{ change: "DOWN", percent: -5, difference: -900 }} period={today} better="up" />);
  expect(chip("▼ 5%")).toHaveStyle({ color: "#B91C1C" });
});

it("for waiting time a drop is green and shown in minutes", () => {
  render(<ComparisonChip comparison={{ change: "DOWN", percent: -13, difference: -3.2 }} period={month} better="down" unit="minutes" />);
  expect(chip("▼ 3 min")).toHaveStyle({ color: "#166534" });
  expect(screen.getByText("vs 1–15 Oct")).toBeInTheDocument();
});

it("neutral figures are grey either way", () => {
  render(<ComparisonChip comparison={{ change: "UP", percent: 40, difference: 4 }} period={today} better="neutral" />);
  expect(chip("▲ 40%")).toHaveStyle({ color: "#475569" });
});

it("says new when there was nothing before", () => {
  render(<ComparisonChip comparison={{ change: "NEW", percent: null, difference: 4000 }} period={month} better="up" />);
  expect(chip("new")).toBeInTheDocument();
  expect(screen.getByText("none on 1–15 Oct")).toBeInTheDocument();
});

it("shows nothing when both periods are zero", () => {
  const { container } = render(<ComparisonChip comparison={{ change: "NONE", percent: null, difference: 0 }} period={today} better="up" />);
  expect(container).toBeEmptyDOMElement();
});

it("can be read by a screen reader", () => {
  render(<ComparisonChip comparison={{ change: "UP", percent: 12, difference: 1 }} period={month} better="up" />);
  expect(screen.getByLabelText("Up 12% vs 1–15 Oct")).toBeInTheDocument();
});
