const money = new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const count = new Intl.NumberFormat("en-US");

/** 1250000 -> "1,250,000"; cents are shown only when there are some, so parts still add up on screen. */
export const formatMoney = (value: number | null | undefined) => money.format(value ?? 0);

export const formatCount = (value: number | null | undefined) => count.format(value ?? 0);

/** 21.4 -> "21 min", 138 -> "2 h 18 min", 0.4 -> "under 1 min", null -> "—". */
export const formatMinutes = (value: number | null | undefined) => {
  if (value === null || value === undefined) return "—";
  if (value < 1) return "under 1 min";
  const total = Math.round(value);
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
};

/** "average of 1 patient" / "average of 42 patients". */
export const averageOf = (n: number, noun: string) => `average of ${formatCount(n)} ${noun}${n === 1 ? "" : "s"}`;

export const plural = (n: number, noun: string) => `${formatCount(n)} ${noun}${n === 1 ? "" : "s"}`;

/** "today", "this week", "this month", "last month" — for sentences like "No paid bills today". */
export const periodWords = (period: string) =>
  ({ TODAY: "today", THIS_WEEK: "this week", THIS_MONTH: "this month", LAST_MONTH: "last month" } as Record<string, string>)[period] ?? "";
