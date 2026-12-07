import { AllergyStatus, Patient } from "../types";

/** One allergy per line, trimmed, blanks dropped. */
export const allergyLines = (text: string | null | undefined): string[] =>
  (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

/** A missing status (an older record, or a list row) means "not yet asked", never "none". */
export const statusOf = (patient: Pick<Patient, "allergyStatus">): AllergyStatus => patient.allergyStatus ?? "NOT_ASKED";

/** The message from an API error body ({ error: "..." }), or a fallback. */
export const apiErrorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.error || err?.response?.data?.message || fallback;
