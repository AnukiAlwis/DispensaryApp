import { Box, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { PeriodInfo, PeriodKey } from "../types";
import { PERIODS, PERIOD_INFO_TEXT, selectedDatesLabel } from "../utils/periodLabels";
import InfoTip from "./InfoTip";

interface PeriodSelectorProps {
  value: PeriodKey;
  onChange: (period: PeriodKey) => void;
  /** The dates the server calculated with, once a card has loaded. */
  dates: PeriodInfo | null;
}

/** Today / This week / This month / Last month, with the exact dates always shown next to it. */
export default function PeriodSelector({ value, onChange, dates }: PeriodSelectorProps) {
  return (
    <Stack alignItems={{ xs: "stretch", md: "flex-end" }} gap={1} sx={{ width: { xs: "100%", md: "auto" } }}>
      <ToggleButtonGroup
        exclusive
        value={value}
        onChange={(_, next: PeriodKey | null) => next && onChange(next)}
        aria-label="Period"
        size="small"
        sx={{
          bgcolor: "#fff",
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, auto)" },
          "& .MuiToggleButton-root": {
            textTransform: "none", fontWeight: 500, px: { xs: 1, sm: 2 }, py: 0.75,
            fontSize: { xs: 14, sm: 15 }, whiteSpace: "nowrap", color: "text.primary",
            border: "1px solid #E2E8F0 !important", m: 0, borderRadius: "8px !important",
          },
          "& .Mui-selected": { bgcolor: "#E8F0FE !important", color: "#0D47A1 !important", fontWeight: 700 },
          gap: 0.5, p: 0.5, borderRadius: 2.5, border: "1px solid #E2E8F0",
        }}
      >
        {PERIODS.map((p) => (
          <ToggleButton key={p.key} value={p.key}>{p.label}</ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: { xs: "flex-start", md: "flex-end" }, minHeight: 28 }}>
        <Typography variant="body2" aria-live="polite">
          {dates && dates.period === value ? selectedDatesLabel(dates) : "\u00a0"}
        </Typography>
        <InfoTip label="the period" text={PERIOD_INFO_TEXT} />
      </Box>
    </Stack>
  );
}
