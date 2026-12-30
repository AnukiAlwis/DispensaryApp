/**
 * Standard dosing-frequency abbreviations with their plain-language meaning.
 * The short code is what gets stored and printed; the meaning is shown to help the doctor pick.
 */
export interface FrequencyTerm {
  code: string;
  meaning: string;
  /** Doses per day, used to work out the quantity to dispense (PRN/SOS/Stat count as one a day). */
  timesPerDay: number;
}

export const FREQUENCY_TERMS: FrequencyTerm[] = [
  { code: "OD", meaning: "Once daily", timesPerDay: 1 },
  { code: "BD", meaning: "Twice daily", timesPerDay: 2 },
  { code: "TDS", meaning: "Three times daily", timesPerDay: 3 },
  { code: "QDS", meaning: "Four times daily", timesPerDay: 4 },
  { code: "Mane", meaning: "In the morning", timesPerDay: 1 },
  { code: "Nocte", meaning: "At night", timesPerDay: 1 },
  { code: "HS", meaning: "At bedtime", timesPerDay: 1 },
  { code: "AC", meaning: "Before meals", timesPerDay: 3 },
  { code: "PC", meaning: "After meals", timesPerDay: 3 },
  { code: "Q4H", meaning: "Every 4 hours", timesPerDay: 6 },
  { code: "Q6H", meaning: "Every 6 hours", timesPerDay: 4 },
  { code: "Q8H", meaning: "Every 8 hours", timesPerDay: 3 },
  { code: "PRN", meaning: "When required", timesPerDay: 1 },
  { code: "SOS", meaning: "If needed (single dose)", timesPerDay: 1 },
  { code: "Stat", meaning: "Immediately, once", timesPerDay: 1 },
  { code: "EOD", meaning: "Every other day", timesPerDay: 1 / 2 },
  { code: "Weekly", meaning: "Once a week", timesPerDay: 1 / 7 },
];

/** The term whose code matches the value (case-insensitive), if any. */
export const findFrequencyTerm = (value: string): FrequencyTerm | undefined => {
  const v = value.trim().toLowerCase();
  return v ? FREQUENCY_TERMS.find((t) => t.code.toLowerCase() === v) : undefined;
};

/** Matches the typed text against both the code and the meaning ("three" finds TDS). */
export const filterFrequencyTerms = (input: string): FrequencyTerm[] => {
  const q = input.trim().toLowerCase();
  if (!q) return FREQUENCY_TERMS;
  return FREQUENCY_TERMS.filter((t) => t.code.toLowerCase().includes(q) || t.meaning.toLowerCase().includes(q));
};

/** For print: "TDS (Three times daily)" for a standard code, the text unchanged otherwise. */
export const formatFrequency = (value: string): string => {
  const term = findFrequencyTerm(value);
  return term ? `${term.code} (${term.meaning})` : value;
};
