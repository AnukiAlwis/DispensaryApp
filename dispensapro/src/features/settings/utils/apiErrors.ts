/** Helpers for reading failed API requests (kept apart from the services so they can be used without axios). */

/** The server's message for a failed request, e.g. "'Fever' is already in the list". */
export const errorMessage = (error: unknown, fallback: string): string => {
  const data = (error as { response?: { data?: Record<string, string> } })?.response?.data;
  if (data && typeof data === "object") {
    if (typeof data.error === "string") return data.error;
    const first = Object.values(data).find((v) => typeof v === "string");
    if (first) return first;
  }
  return fallback;
};

export const isConflict = (error: unknown): boolean =>
  (error as { response?: { status?: number } })?.response?.status === 409;
