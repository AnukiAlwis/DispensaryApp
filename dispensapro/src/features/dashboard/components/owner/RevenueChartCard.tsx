import { Box, Stack, Typography } from "@mui/material";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import dayjs from "dayjs";
import DashboardCard from "../DashboardCard";
import { RevenueLineChart } from "../charts";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey, RevenueSeries } from "../../types";
import { comparedWith, titleDates } from "../../utils/periodLabels";
import { periodWords } from "../../utils/format";

export const pointLabel = (series: RevenueSeries, i: number) => {
  const p = series.points[i];
  return series.bucket === "HOUR" ? `${String(p.hour).padStart(2, "0")}:00` : dayjs(p.date).format("D");
};

export default function RevenueChartCard({ period }: { period: PeriodKey }) {
  const query = useDashboardCard("owner-revenue-series", period, () => dashboardService.ownerRevenueSeries(period));
  return (
    <DashboardCard
      title="Revenue over time"
      icon={<ShowChartIcon />}
      info={DEFINITIONS.revenueChart}
      query={query}
      isEmpty={(s) => s.points.every((p) => p.current === 0 && (p.previous ?? 0) === 0)}
      emptyTitle={`No paid bills ${periodWords(period)}`}
      emptyText="Paid bills will show here."
    >
      {(s) => {
        const hourly = s.bucket === "HOUR";
        const currentLabel = periodWords(s.period.period).replace(/^./, (c) => c.toUpperCase());
        const previousLabel = comparedWith(s.period);
        const sundays = hourly ? [] : s.points.filter((p) => dayjs(p.date).day() === 0).map((p) => dayjs(p.date).format("D"));
        return (
          <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: -1.5, mb: 1 }}>
              Paid bills per {hourly ? "hour" : "day"}, LKR · {titleDates(s.period)}
            </Typography>
            <RevenueLineChart
              points={s.points.map((p, i) => ({ label: pointLabel(s, i), current: p.current, previous: p.previous }))}
              currentLabel={currentLabel}
              previousLabel={previousLabel}
            />
            <Stack direction="row" justifyContent="center">
              <Typography variant="body2" color="text.secondary">
                {hourly ? "Hour of the day" : `Day of month${sundays.length ? ` (Sundays: ${sundays.join(", ")})` : ""}`}
                {" · dashed line: "}{previousLabel}
              </Typography>
            </Stack>
          </Box>
        );
      }}
    </DashboardCard>
  );
}
