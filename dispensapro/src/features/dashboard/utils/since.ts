import dayjs from "dayjs";

/** How long ago something started, in plain words: "25 min ago", "2 h ago", "yesterday 16:40", "Mon 14 Dec 16:40". */
export const sinceText = (iso: string | null, nowIso?: string) => {
  if (!iso) return "";
  const at = dayjs(iso);
  const now = nowIso ? dayjs(nowIso) : dayjs();
  if (at.isSame(now, "day")) {
    const minutes = Math.max(0, now.diff(at, "minute"));
    if (minutes < 60) return `${minutes} min ago`;
    return `${Math.floor(minutes / 60)} h ago`;
  }
  if (at.isSame(now.subtract(1, "day"), "day")) return `yesterday ${at.format("HH:mm")}`;
  if (at.isSame(now, "year")) return at.format("ddd D MMM HH:mm");
  return at.format("D MMM YYYY HH:mm");
};
