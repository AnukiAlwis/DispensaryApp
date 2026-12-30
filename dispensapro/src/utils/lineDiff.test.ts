import { lineDiff } from "./lineDiff";

const summary = (before: string | null, after: string | null) => {
  const d = lineDiff(before, after);
  return { added: d.added, removed: d.removed, ops: d.ops.map((o) => `${o.type}:${o.text}`) };
};

describe("lineDiff", () => {
  test("the first save: every line is added and nothing is removed", () => {
    expect(summary("", "Diabetes\nCoronary bypass, 2021")).toEqual({
      added: 2,
      removed: 0,
      ops: ["add:Diabetes", "add:Coronary bypass, 2021"],
    });
  });

  test("null and empty before behave the same", () => {
    expect(lineDiff(null, "a").added).toBe(1);
    expect(lineDiff(undefined, "a").added).toBe(1);
  });

  test("identical texts have no changes", () => {
    const d = lineDiff("a\nb", "a\nb");
    expect(d.added).toBe(0);
    expect(d.removed).toBe(0);
    expect(d.ops.every((o) => o.type === "same")).toBe(true);
  });

  test("an appended line is one addition and keeps the rest unchanged", () => {
    expect(summary("Hypertension", "Hypertension\nAsthma")).toEqual({
      added: 1,
      removed: 0,
      ops: ["same:Hypertension", "add:Asthma"],
    });
  });

  test("a removed line is one removal", () => {
    expect(summary("a\nb\nc", "a\nc")).toEqual({ added: 0, removed: 1, ops: ["same:a", "remove:b", "same:c"] });
  });

  test("an edited line is one removal and one addition, in order", () => {
    expect(summary("Diabetes since 2010", "Diabetes since 2008")).toEqual({
      added: 1,
      removed: 1,
      ops: ["remove:Diabetes since 2010", "add:Diabetes since 2008"],
    });
  });

  test("clearing everything removes every line", () => {
    expect(summary("a\nb", "")).toEqual({ added: 0, removed: 2, ops: ["remove:a", "remove:b"] });
  });

  test("a line inserted in the middle keeps the surrounding lines", () => {
    expect(summary("a\nc", "a\nb\nc")).toEqual({ added: 1, removed: 0, ops: ["same:a", "add:b", "same:c"] });
  });

  test("windows and unix line endings are treated the same", () => {
    const d = lineDiff("a\r\nb", "a\nb");
    expect(d.added).toBe(0);
    expect(d.removed).toBe(0);
  });

  test("a reordered pair shows as a move (one line out, one in), never as duplicates", () => {
    const d = lineDiff("a\nb", "b\na");
    expect(d.added).toBe(1);
    expect(d.removed).toBe(1);
  });

  test("repeated identical lines are matched one for one", () => {
    expect(summary("x\nx", "x\nx\nx")).toEqual({ added: 1, removed: 0, ops: ["same:x", "same:x", "add:x"] });
  });

  test("the result reconstructs both texts", () => {
    const before = "one\ntwo\nthree\nfour";
    const after = "one\n2\nthree\nfive\nsix";
    const { ops } = lineDiff(before, after);
    expect(ops.filter((o) => o.type !== "add").map((o) => o.text).join("\n")).toBe(before);
    expect(ops.filter((o) => o.type !== "remove").map((o) => o.text).join("\n")).toBe(after);
  });
});
