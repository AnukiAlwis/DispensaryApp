/**
 * Pure helpers for word suggestions inside free text. A box can hold several entries separated by
 * commas, semicolons or line breaks ("Headache, Fainting"); suggestions follow the entry being typed.
 */

export const MIN_QUERY_LENGTH = 2;
/** The "Add … to Symptoms" row needs a slightly longer entry, so two letters never offer to add "fa". */
export const MIN_ADD_LENGTH = 3;
export const MAX_SUGGESTIONS = 8;

const SEPARATOR = /[,;\n]/;

export interface Entry {
  /** Index in the text where the current entry starts (after the separator and leading spaces). */
  start: number;
  /** The typed text of the current entry, from `start` to the caret. */
  query: string;
}

/** The entry the caret is in: text after the last separator before the caret, leading spaces skipped. */
export function currentEntry(text: string, caret: number): Entry {
  let start = 0;
  for (let i = Math.min(caret, text.length) - 1; i >= 0; i--) {
    if (SEPARATOR.test(text[i])) {
      start = i + 1;
      break;
    }
  }
  while (start < caret && (text[start] === " " || text[start] === "\t")) start++;
  return { start, query: text.slice(start, caret) };
}

const norm = (s: string) => s.trim().toLowerCase();

/** Index where `query` matches `term`: at the start (0), or at the start of a later word; -1 if not. */
export function matchIndex(term: string, query: string): number {
  const t = term.toLowerCase();
  const q = norm(query);
  if (!q) return -1;
  if (t.startsWith(q)) return 0;
  for (let i = 1; i < t.length; i++) {
    if (/[\s\-/(]/.test(t[i - 1]) && t.startsWith(q, i)) return i;
  }
  return -1;
}

const alpha = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });

/** Matching words: those starting with the query first, then those with a later word starting with it; each A–Z. */
export function matchTerms(terms: string[], query: string, limit = MAX_SUGGESTIONS): string[] {
  if (norm(query).length === 0) return [];
  const starts: string[] = [];
  const inside: string[] = [];
  for (const term of terms) {
    const i = matchIndex(term, query);
    if (i === 0) starts.push(term);
    else if (i > 0) inside.push(term);
  }
  return [...starts.sort(alpha), ...inside.sort(alpha)].slice(0, limit);
}

/** True when the list already holds the entry, ignoring case and surrounding spaces. */
export function hasExactTerm(terms: string[], query: string): boolean {
  const q = norm(query);
  return q.length > 0 && terms.some((t) => norm(t) === q);
}

/** Replace the current entry (start..caret) with the word; text after the caret is kept. */
export function applyTerm(text: string, start: number, caret: number, term: string): { text: string; caret: number } {
  return { text: text.slice(0, start) + term + text.slice(caret), caret: start + term.length };
}

/** Split a word into [before, matched, after] for showing the typed letters in bold. */
export function splitMatch(term: string, query: string): [string, string, string] {
  const i = matchIndex(term, query);
  if (i < 0) return [term, "", ""];
  const len = norm(query).length;
  return [term.slice(0, i), term.slice(i, i + len), term.slice(i + len)];
}
