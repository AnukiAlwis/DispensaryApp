import dayjs, { Dayjs } from "dayjs";
import { PeriodInfo, PeriodKey } from "../types";

// Every label is built from the dates the server calculated with, never from the period name alone,
// so what is shown always matches what was counted.

const day = (d: Dayjs) => d.format("ddd D MMM");

/** The last moment inside [from, to): "now" for periods that run up to now, otherwise just before to. */
const lastDayOf = (to: string, runsToNow: boolean) => (runsToNow ? dayjs(to) : dayjs(to).subtract(1, "millisecond"));

/** "Mon 21 Dec", "Mon 15 – Sun 21 Dec", "Mon 30 Nov – Sun 6 Dec". */
export const weekdayRange = (from: Dayjs, last: Dayjs) => {
  if (from.isSame(last, "day")) return day(from);
  if (from.isSame(last, "month")) return `${from.format("ddd D")} – ${day(last)}`;
  if (from.isSame(last, "year")) return `${day(from)} – ${day(last)}`;
  return `${from.format("ddd D MMM YYYY")} – ${last.format("ddd D MMM YYYY")}`;
};

/** "1–15 Nov", "30 Nov – 6 Dec", "21 Dec". */
export const shortRange = (from: Dayjs, last: Dayjs) => {
  if (from.isSame(last, "day")) return from.format("D MMM");
  if (from.isSame(last, "month")) return `${from.format("D")}–${last.format("D MMM")}`;
  if (from.isSame(last, "year")) return `${from.format("D MMM")} – ${last.format("D MMM")}`;
  return `${from.format("D MMM YYYY")} – ${last.format("D MMM YYYY")}`;
};

const isWholeMonth = (from: string, to: string) => {
  const f = dayjs(from);
  return f.date() === 1 && f.hour() === 0 && f.minute() === 0 && f.add(1, "month").isSame(dayjs(to));
};

/** The dates shown next to the period selector: "Mon 21 Dec · 00:00 – 11:00", "Tue 1 – Mon 21 Dec". */
export const selectedDatesLabel = (p: PeriodInfo) => {
  const from = dayjs(p.from);
  if (p.period === "TODAY") return `${day(from)} · 00:00 – ${dayjs(p.to).format("HH:mm")}`;
  return weekdayRange(from, lastDayOf(p.to, p.runsToNow));
};

/** The compared dates without "vs": "yesterday by 11:00", "1–15 Nov", "Mon 14 Dec by 11:00", "all of November". */
export const comparedWith = (p: PeriodInfo) => {
  const from = dayjs(p.previousFrom);
  const to = dayjs(p.previousTo);
  if (p.period === "TODAY") return `yesterday by ${to.format("HH:mm")}`;
  if (isWholeMonth(p.previousFrom, p.previousTo)) return `all of ${from.format("MMMM")}`;
  const last = lastDayOf(p.previousTo, p.runsToNow);
  if (from.isSame(last, "day")) return `${day(from)} by ${to.format("HH:mm")}`;
  return shortRange(from, last);
};

/** "vs 1–15 Nov" — always names the dates, never only "vs last month". */
export const comparisonLabel = (p: PeriodInfo) => `vs ${comparedWith(p)}`;

/** Shown next to "new" when the compared period had nothing: "none on 1–15 Nov", "none yesterday by 11:00". */
export const noneLabel = (p: PeriodInfo) => {
  const compared = comparedWith(p);
  if (p.period === "TODAY") return `none ${compared}`;
  if (compared.startsWith("all of ")) return `none in ${compared.slice("all of ".length)}`;
  return `none on ${compared}`;
};

/** The comparison tooltip: how the compared dates were chosen, in plain words. */
export const comparisonExplanation = (p: PeriodInfo) => {
  switch (p.period) {
    case "TODAY":
      return "Compared with yesterday, up to the same time, so the comparison is fair.";
    case "THIS_WEEK":
      return "Compared with the same days last week, up to the same time, so the comparison is fair.";
    case "THIS_MONTH":
      return isWholeMonth(p.previousFrom, p.previousTo)
        ? `Last month has fewer days, so all of ${dayjs(p.previousFrom).format("MMMM")} is used.`
        : "Compared with the same days last month, up to the same time, so the comparison is fair.";
    case "LAST_MONTH":
      return `Compared with all of ${dayjs(p.previousFrom).format("MMMM")}: a whole month against a whole month.`;
  }
};

/** Short dates for titles: "1–21 Dec", "21 Dec", "November". */
export const titleDates = (p: PeriodInfo) => {
  if (isWholeMonth(p.from, p.to)) return dayjs(p.from).format("MMMM");
  return shortRange(dayjs(p.from), lastDayOf(p.to, p.runsToNow));
};

export const PERIOD_INFO_TEXT = "Weeks start on Monday. Today, This week and This month run up to now.";

export const PERIODS: { key: PeriodKey; label: string; param: string }[] = [
  { key: "TODAY", label: "Today", param: "today" },
  { key: "THIS_WEEK", label: "This week", param: "this-week" },
  { key: "THIS_MONTH", label: "This month", param: "this-month" },
  { key: "LAST_MONTH", label: "Last month", param: "last-month" },
];

export const periodFromParam = (param: string | null): PeriodKey =>
  PERIODS.find((p) => p.param === param)?.key ?? "TODAY";

export const paramFromPeriod = (key: PeriodKey) => PERIODS.find((p) => p.key === key)!.param;
