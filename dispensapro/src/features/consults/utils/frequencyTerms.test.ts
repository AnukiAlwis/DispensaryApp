import { filterFrequencyTerms, findFrequencyTerm, formatFrequency } from "./frequencyTerms";

describe("frequencyTerms", () => {
  test("formatFrequency prints the code with its meaning, and other text unchanged", () => {
    expect(formatFrequency("TDS")).toBe("TDS (Three times daily)");
    expect(formatFrequency("nocte")).toBe("Nocte (At night)");
    expect(formatFrequency("After lunch")).toBe("After lunch");
  });

  test("findFrequencyTerm matches the whole code only", () => {
    expect(findFrequencyTerm("EOD")?.meaning).toBe("Every other day");
    expect(findFrequencyTerm("O")).toBeUndefined();
    expect(findFrequencyTerm("")).toBeUndefined();
  });

  test("search matches code or meaning", () => {
    expect(filterFrequencyTerms("night").map((t) => t.code)).toEqual(["Nocte"]);
    expect(filterFrequencyTerms("tds").map((t) => t.code)).toEqual(["TDS"]);
  });
});
