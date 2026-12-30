export type DiffOp = { type: "same" | "add" | "remove"; text: string };

export interface LineDiff {
  ops: DiffOp[];
  added: number;
  removed: number;
}

/** Text to lines: empty text has no lines (not one empty line); \r\n and \n are the same. */
const toLines = (text: string | null | undefined): string[] => {
  if (!text) return [];
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
};

/**
 * A line-by-line difference between two texts (longest common subsequence), in reading order.
 * Histories are short free text, so the quadratic table is more than fast enough.
 */
export function lineDiff(before: string | null | undefined, after: string | null | undefined): LineDiff {
  const a = toLines(before);
  const b = toLines(after);

  // lcs[i][j] = length of the common subsequence of a[i..] and b[j..]
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      ops.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      ops.push({ type: "remove", text: a[i++] });
    } else {
      ops.push({ type: "add", text: b[j++] });
    }
  }
  while (i < a.length) ops.push({ type: "remove", text: a[i++] });
  while (j < b.length) ops.push({ type: "add", text: b[j++] });

  return {
    ops,
    added: ops.filter((o) => o.type === "add").length,
    removed: ops.filter((o) => o.type === "remove").length,
  };
}
