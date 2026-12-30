import { averageOf, formatMinutes, formatMoney } from "./format";

it("formats money without hiding cents", () => {
  expect(formatMoney(1250000)).toBe("1,250,000");
  expect(formatMoney(1071.78)).toBe("1,071.78");
  expect(formatMoney(null)).toBe("0");
});

it("formats minutes in plain words", () => {
  expect(formatMinutes(21.4)).toBe("21 min");
  expect(formatMinutes(138.4)).toBe("2 h 18 min");
  expect(formatMinutes(120)).toBe("2 h");
  expect(formatMinutes(0.3)).toBe("under 1 min");
  expect(formatMinutes(null)).toBe("—");
});

it("says how many records an average is based on", () => {
  expect(averageOf(1, "patient")).toBe("average of 1 patient");
  expect(averageOf(486, "patient")).toBe("average of 486 patients");
});
