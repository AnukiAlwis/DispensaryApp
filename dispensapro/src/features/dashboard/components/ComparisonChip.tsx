import { Box, Tooltip, Typography } from "@mui/material";
import { Comparison, PeriodInfo } from "../types";
import { comparisonExplanation, comparisonLabel, noneLabel } from "../utils/periodLabels";
import { formatMinutes } from "../utils/format";

interface ComparisonChipProps {
  comparison: Comparison;
  period: PeriodInfo;
  /** Which direction is better: "up" (patients, revenue), "down" (waiting time) or "neutral" (grey). */
  better: "up" | "down" | "neutral";
  /** "percent" (default) or "minutes" for a change in minutes ("▼ 3 min"). */
  unit?: "percent" | "minutes";
}

const COLORS = {
  good: { bg: "#DCFCE7", fg: "#166534" },
  bad: { bg: "#FEE2E2", fg: "#B91C1C" },
  neutral: { bg: "#EEF2F7", fg: "#475569" },
};

/**
 * "▲ 12%  vs 1–15 Nov". Green when better, red when worse, grey when neither is clearly better.
 * Always names the compared dates; hovering or focusing it says how they were chosen.
 * Shows nothing when both periods are zero.
 */
export default function ComparisonChip({ comparison, period, better, unit = "percent" }: ComparisonChipProps) {
  const { change, percent, difference } = comparison;
  if (change === "NONE") return null;

  let text: string;
  let tone: keyof typeof COLORS = "neutral";
  let note = comparisonLabel(period);
  let spoken: string;

  if (change === "NEW") {
    text = "new";
    note = noneLabel(period);
    spoken = `New: ${note}`;
  } else if (unit === "minutes") {
    const minutes = Math.round(Math.abs(difference));
    if (change === "SAME" || minutes === 0) {
      text = "same";
      spoken = `About the same ${note}`;
    } else {
      text = `${change === "UP" ? "▲" : "▼"} ${formatMinutes(minutes)}`;
      spoken = `${change === "UP" ? "Up" : "Down"} ${formatMinutes(minutes)} ${note}`;
    }
  } else if (change === "SAME") {
    text = "same";
    spoken = `The same ${note}`;
  } else {
    text = `${change === "UP" ? "▲" : "▼"} ${Math.abs(percent ?? 0)}%`;
    spoken = `${change === "UP" ? "Up" : "Down"} ${Math.abs(percent ?? 0)}% ${note}`;
  }

  if ((change === "UP" || change === "DOWN") && better !== "neutral" && text !== "same") {
    const isBetter = (change === "UP") === (better === "up");
    tone = isBetter ? "good" : "bad";
  }

  return (
    <Tooltip title={change === "NEW" ? "Nothing was recorded on the compared dates, so there is no percentage." : comparisonExplanation(period)}
      arrow enterTouchDelay={0} leaveTouchDelay={6000}>
      <Box
        tabIndex={0}
        aria-label={spoken}
        sx={{ display: "inline-flex", alignItems: "center", gap: 1, flexWrap: "wrap", outline: "none",
          "&:focus-visible": { boxShadow: "0 0 0 2px #93C5FD", borderRadius: 1 } }}
        onClick={(e) => e.stopPropagation()}
      >
        <Box component="span" sx={{ px: 1, py: 0.25, borderRadius: 999, fontSize: 13, fontWeight: 700,
          bgcolor: COLORS[tone].bg, color: COLORS[tone].fg, whiteSpace: "nowrap" }}>
          {text}
        </Box>
        <Typography component="span" variant="body2" color="text.secondary">{note}</Typography>
      </Box>
    </Tooltip>
  );
}
