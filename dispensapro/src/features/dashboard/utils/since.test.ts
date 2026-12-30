import { sinceText } from "./since";

const now = "2026-12-21T11:00:00";

it("says how long ago, in plain words", () => {
  expect(sinceText("2026-12-21T10:35:00", now)).toBe("25 min ago");
  expect(sinceText("2026-12-21T08:40:00", now)).toBe("2 h ago");
  expect(sinceText("2026-12-20T16:40:00", now)).toBe("yesterday 16:40");
  expect(sinceText("2026-12-14T16:40:00", now)).toBe("Mon 14 Dec 16:40");
  expect(sinceText("2025-10-11T22:00:00", now)).toBe("11 Oct 2025 22:00");
  expect(sinceText(null, now)).toBe("");
});
