import { Box, Stack, Tooltip, Typography } from "@mui/material";
import InfoTip from "../InfoTip";
import { DEFINITIONS } from "../../definitions";

const SHADES = ["#EEF3FB", "#C9DAF5", "#9DBCEB", "#5E93DE", "#0D47A1"];
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** The hours shown: at least 07:00–21:00, widened to include every hour with check-ins. */
export const visibleHours = (counts: number[]) => {
  const used = counts.map((c, h) => (c > 0 ? h : -1)).filter((h) => h >= 0);
  return { first: Math.min(7, ...used), last: Math.max(20, ...used) };
};

/** The busiest hours in words: the busiest hour and its neighbours that are nearly as busy. */
export const busiestRange = (counts: number[]) => {
  const max = Math.max(0, ...counts);
  if (max === 0) return null;
  const peak = counts.indexOf(max);
  let from = peak;
  let to = peak;
  while (from > 0 && counts[from - 1] >= max * 0.75) from--;
  while (to < 23 && counts[to + 1] >= max * 0.75) to++;
  return `${hh(from)}–${hh(to + 1)}`;
};

const shade = (count: number, max: number) => (max === 0 || count === 0 ? 0 : Math.min(4, Math.ceil((count / max) * 4)));

/** Check-ins by hour of day as a row of shaded cells; each cell says its exact count on hover, focus or tap. */
export default function BusyHoursStrip({ counts }: { counts: number[] }) {
  const { first, last } = visibleHours(counts);
  const max = Math.max(0, ...counts);
  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const busiest = busiestRange(counts);
  const outside = counts.some((c, h) => c > 0 && (h < first || h > last));

  return (
    <Box>
      <Stack direction="row" alignItems="center">
        <Typography sx={{ fontWeight: 600 }}>Busiest hours</Typography>
        <InfoTip label="Busiest hours" text={DEFINITIONS.busiestHours} />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        By check-in time · showing {hh(first)}–{hh(last + 1)}{!outside && max > 0 ? " (no check-ins outside these hours)" : ""}
      </Typography>
      <Box sx={{ overflowX: "auto" }}>
        <Box role="list" aria-label="Check-ins by hour" sx={{ display: "grid", gridTemplateColumns: `repeat(${hours.length}, minmax(26px, 1fr))`, gap: "3px" }}>
          {hours.map((h) => {
            const n = counts[h] ?? 0;
            const label = `${hh(h)}–${hh(h + 1)} · ${n} check-in${n === 1 ? "" : "s"}`;
            return (
              <Tooltip key={h} title={label} arrow enterTouchDelay={0} leaveTouchDelay={4000}>
                <Box role="listitem" tabIndex={0} aria-label={label}
                  sx={{ height: 44, borderRadius: 1, bgcolor: SHADES[shade(n, max)], outline: "none",
                    "&:focus-visible": { boxShadow: "0 0 0 2px #F59E0B" } }} />
              </Tooltip>
            );
          })}
          {hours.map((h) => (
            <Typography key={`l${h}`} variant="caption" aria-hidden
              sx={{ textAlign: "center", color: "text.secondary", fontWeight: shade(counts[h] ?? 0, max) === 4 ? 700 : 400 }}>
              {String(h).padStart(2, "0")}
            </Typography>
          ))}
        </Box>
      </Box>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 1 }} flexWrap="wrap">
        <Typography variant="body2" color="text.secondary">Fewer</Typography>
        {SHADES.map((c) => <Box key={c} sx={{ width: 16, height: 10, bgcolor: c, borderRadius: 0.5 }} aria-hidden />)}
        <Typography variant="body2" color="text.secondary">More check-ins</Typography>
      </Stack>
      <Typography variant="body2" sx={{ mt: 1 }}>
        {busiest ? `Darkest = most check-ins (busiest: ${busiest}). Hover or tap an hour for its count.` : "No check-ins in this period."}
      </Typography>
    </Box>
  );
}
