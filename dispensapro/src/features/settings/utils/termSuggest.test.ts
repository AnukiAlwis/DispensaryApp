import { applyTerm, currentEntry, hasExactTerm, matchTerms, splitMatch } from "./termSuggest";

describe("currentEntry", () => {
  test("is the text after the last comma, without leading spaces", () => {
    expect(currentEntry("Headache, fa", 12)).toEqual({ start: 10, query: "fa" });
  });

  test("a line break or semicolon also starts a new entry", () => {
    expect(currentEntry("Headache\nvo", 11)).toEqual({ start: 9, query: "vo" });
    expect(currentEntry("Fever; co", 9)).toEqual({ start: 7, query: "co" });
  });

  test("only the text before the caret counts", () => {
    expect(currentEntry("Headache, fa, Cough", 12)).toEqual({ start: 10, query: "fa" });
  });

  test("right after a separator the entry is empty", () => {
    expect(currentEntry("Headache, ", 10).query).toBe("");
  });

  test("the first entry starts at 0", () => {
    expect(currentEntry("he", 2)).toEqual({ start: 0, query: "he" });
  });
});

describe("matchTerms", () => {
  const terms = ["Pain in the head", "Headache", "Head injury", "Fever", "Shortness of breath", "Gastro-oesophageal reflux disease"];

  test("words starting with the query come first, then later-word matches, each A–Z", () => {
    expect(matchTerms(terms, "head")).toEqual(["Head injury", "Headache", "Pain in the head"]);
  });

  test("ignores case", () => {
    expect(matchTerms(terms, "HEAD")).toEqual(matchTerms(terms, "head"));
  });

  test("matches the start of a word after a hyphen", () => {
    expect(matchTerms(terms, "oeso")).toEqual(["Gastro-oesophageal reflux disease"]);
  });

  test("does not match in the middle of a word", () => {
    expect(matchTerms(terms, "ache")).toEqual([]);
  });

  test("returns at most the limit", () => {
    const many = Array.from({ length: 12 }, (_, i) => `Fever ${String(i).padStart(2, "0")}`);
    expect(matchTerms(many, "fe")).toHaveLength(8);
  });

  test("an empty query matches nothing", () => {
    expect(matchTerms(terms, "  ")).toEqual([]);
  });
});

describe("hasExactTerm", () => {
  test("ignores case and surrounding spaces", () => {
    expect(hasExactTerm(["Headache"], " headache ")).toBe(true);
    expect(hasExactTerm(["Headache"], "Head")).toBe(false);
  });
});

describe("applyTerm", () => {
  test("replaces only the current entry and puts the caret after the word", () => {
    expect(applyTerm("Headache, fa", 10, 12, "Fainting")).toEqual({ text: "Headache, Fainting", caret: 18 });
  });

  test("keeps the text after the caret", () => {
    expect(applyTerm("fa, Cough", 0, 2, "Fainting")).toEqual({ text: "Fainting, Cough", caret: 8 });
  });
});

describe("splitMatch", () => {
  test("bolds the typed prefix", () => {
    expect(splitMatch("Fainting", "fa")).toEqual(["", "Fa", "inting"]);
  });

  test("bolds a later-word match", () => {
    expect(splitMatch("Pain in the head", "hea")).toEqual(["Pain in the ", "hea", "d"]);
  });
});
