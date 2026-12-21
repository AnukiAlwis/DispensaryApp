import {
  comparisonExplanation, comparisonLabel, noneLabel, paramFromPeriod, periodFromParam,
  selectedDatesLabel, titleDates,
} from "./periodLabels";
import { PeriodInfo } from "../types";

// Monday 21 December 2026, 11:00
const today: PeriodInfo = {
  period: "TODAY", from: "2026-12-21T00:00:00", to: "2026-12-21T11:00:00",
  previousFrom: "2026-12-20T00:00:00", previousTo: "2026-12-20T11:00:00", runsToNow: true, now: "2026-12-21T11:00:00",
};
const thisWeekOnMonday: PeriodInfo = {
  period: "THIS_WEEK", from: "2026-12-21T00:00:00", to: "2026-12-21T11:00:00",
  previousFrom: "2026-12-14T00:00:00", previousTo: "2026-12-14T11:00:00", runsToNow: true, now: "2026-12-21T11:00:00",
};
const thisWeekOnSunday: PeriodInfo = {
  period: "THIS_WEEK", from: "2025-12-15T00:00:00", to: "2025-12-21T18:30:00",
  previousFrom: "2025-12-08T00:00:00", previousTo: "2025-12-14T18:30:00", runsToNow: true, now: "2025-12-21T18:30:00",
};
const thisMonth: PeriodInfo = {
  period: "THIS_MONTH", from: "2026-12-01T00:00:00", to: "2026-12-15T11:00:00",
  previousFrom: "2026-11-01T00:00:00", previousTo: "2026-11-15T11:00:00", runsToNow: true, now: "2026-12-15T11:00:00",
};
const thisMonthOn31st: PeriodInfo = {
  period: "THIS_MONTH", from: "2026-12-01T00:00:00", to: "2026-12-31T09:00:00",
  previousFrom: "2026-11-01T00:00:00", previousTo: "2026-12-01T00:00:00", runsToNow: true, now: "2026-12-31T09:00:00",
};
const lastMonth: PeriodInfo = {
  period: "LAST_MONTH", from: "2026-11-01T00:00:00", to: "2026-12-01T00:00:00",
  previousFrom: "2026-10-01T00:00:00", previousTo: "2026-11-01T00:00:00", runsToNow: false, now: null,
};

describe("the dates shown next to the period selector", () => {
  it("shows today with the time it runs to", () => {
    expect(selectedDatesLabel(today)).toBe("Mon 21 Dec · 00:00 – 11:00");
  });
  it("shows a week from Monday", () => {
    expect(selectedDatesLabel(thisWeekOnSunday)).toBe("Mon 15 – Sun 21 Dec");
    expect(selectedDatesLabel(thisWeekOnMonday)).toBe("Mon 21 Dec");
  });
  it("shows this month so far and the whole of last month", () => {
    expect(selectedDatesLabel(thisMonth)).toBe("Tue 1 – Tue 15 Dec");
    expect(selectedDatesLabel(lastMonth)).toBe("Sun 1 – Mon 30 Nov");
  });
});

describe("the comparison always names its dates", () => {
  it("today against yesterday by the same time", () => {
    expect(comparisonLabel(today)).toBe("vs yesterday by 11:00");
    expect(noneLabel(today)).toBe("none yesterday by 11:00");
  });
  it("this month against the same days last month", () => {
    expect(comparisonLabel(thisMonth)).toBe("vs 1–15 Nov");
    expect(noneLabel(thisMonth)).toBe("none on 1–15 Nov");
    expect(comparisonExplanation(thisMonth)).toBe(
      "Compared with the same days last month, up to the same time, so the comparison is fair.");
  });
  it("a week that has only just started", () => {
    expect(comparisonLabel(thisWeekOnMonday)).toBe("vs Mon 14 Dec by 11:00");
    expect(comparisonLabel(thisWeekOnSunday)).toBe("vs 8–14 Dec");
  });
  it("says when a shorter last month is used whole", () => {
    expect(comparisonLabel(thisMonthOn31st)).toBe("vs all of November");
    expect(comparisonExplanation(thisMonthOn31st)).toBe("Last month has fewer days, so all of November is used.");
  });
  it("last month against all of the month before", () => {
    expect(comparisonLabel(lastMonth)).toBe("vs all of October");
    expect(noneLabel(lastMonth)).toBe("none in October");
    expect(comparisonExplanation(lastMonth)).toBe("Compared with all of October: a whole month against a whole month.");
  });
});

describe("titles and address bar", () => {
  it("uses short dates in titles", () => {
    expect(titleDates(thisMonth)).toBe("1–15 Dec");
    expect(titleDates(lastMonth)).toBe("November");
    expect(titleDates(today)).toBe("21 Dec");
  });
  it("reads and writes the period in the address bar", () => {
    expect(periodFromParam("this-month")).toBe("THIS_MONTH");
    expect(periodFromParam(null)).toBe("TODAY");
    expect(periodFromParam("nonsense")).toBe("TODAY");
    expect(paramFromPeriod("LAST_MONTH")).toBe("last-month");
  });
});
