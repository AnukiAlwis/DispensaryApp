import { busiestRange, visibleHours } from "./BusyHoursStrip";

const counts = (entries: Record<number, number>) => Array.from({ length: 24 }, (_, h) => entries[h] ?? 0);

it("names the busiest hours in words", () => {
  expect(busiestRange(counts({ 9: 5, 17: 40, 18: 38, 19: 12 }))).toBe("17:00–19:00");
  expect(busiestRange(counts({ 10: 3 }))).toBe("10:00–11:00");
  expect(busiestRange(counts({}))).toBeNull();
});

it("shows at least 07:00–21:00, wider when there are check-ins outside it", () => {
  expect(visibleHours(counts({ 13: 1 }))).toEqual({ first: 7, last: 20 });
  expect(visibleHours(counts({ 5: 1, 22: 2 }))).toEqual({ first: 5, last: 22 });
  expect(visibleHours(counts({}))).toEqual({ first: 7, last: 20 });
});
