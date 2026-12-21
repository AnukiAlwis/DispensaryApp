// The two charts, kept in one file so component tests can replace them (the chart library does not
// load under Jest).
import { Box } from "@mui/material";
import { LineChart } from "@mui/x-charts/LineChart";
import { BarChart } from "@mui/x-charts/BarChart";

interface LinePoint {
  label: string;
  current: number;
  previous: number | null;
}

/** Revenue over time: a solid line for the period and a dashed line for the compared period. */
export function RevenueLineChart({ points, currentLabel, previousLabel, height = 300 }: {
  points: LinePoint[]; currentLabel: string; previousLabel: string; height?: number;
}) {
  return (
    <Box sx={{ width: "100%", "& .MuiLineElement-series-previous": { strokeDasharray: "6 5" } }}>
      <LineChart
        height={height}
        xAxis={[{ data: points.map((p) => p.label), scaleType: "point" }]}
        yAxis={[{ valueFormatter: (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${v}`), min: 0 }]}
        series={[
          { id: "current", data: points.map((p) => p.current), label: currentLabel, color: "#0D47A1", showMark: true, curve: "linear",
            valueFormatter: (v) => (v === null ? "—" : `LKR ${v.toLocaleString("en-US")}`) },
          { id: "previous", data: points.map((p) => p.previous), label: previousLabel, color: "#94A3B8", showMark: false, curve: "linear",
            valueFormatter: (v) => (v === null ? "no such day" : `LKR ${v.toLocaleString("en-US")}`) },
        ]}
        grid={{ horizontal: true }}
        margin={{ left: 56, right: 16, top: 16, bottom: 32 }}
      />
    </Box>
  );
}

/** Patients per day (or hour): one bar each; highlighted bars (Sundays) are lighter. */
export function PatientsBarChart({ labels, counts, lighter, height = 240 }: {
  labels: string[]; counts: number[]; lighter: boolean[]; height?: number;
}) {
  return (
    <BarChart
      height={height}
      xAxis={[{
        data: labels, scaleType: "band",
        colorMap: { type: "ordinal", values: labels, colors: labels.map((_, i) => (lighter[i] ? "#93B4E8" : "#0D47A1")) },
      }]}
      yAxis={[{ min: 0, tickMinStep: 1 }]}
      series={[{ data: counts, label: "Patients seen", valueFormatter: (v) => `${v ?? 0} patients` }]}
      slotProps={{ legend: { hidden: true } }}
      grid={{ horizontal: true }}
      margin={{ left: 40, right: 8, top: 16, bottom: 32 }}
    />
  );
}
