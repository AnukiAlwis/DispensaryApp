import { useState } from "react";
import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TableSortLabel, Typography } from "@mui/material";
import BarChartIcon from "@mui/icons-material/BarChart";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DashboardCard from "../DashboardCard";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { DoctorRow, PeriodKey } from "../../types";
import { formatCount, formatMinutes, formatMoney, periodWords } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

type SortKey = "doctorName" | "patientsSeen" | "revenue" | "doctorFees" | "discounts" | "consultation" | "waiting";

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: "doctorName", label: "Doctor", numeric: false },
  { key: "patientsSeen", label: "Patients", numeric: true },
  { key: "revenue", label: "Revenue (LKR)", numeric: true },
  { key: "doctorFees", label: "Doctor fees", numeric: true },
  { key: "discounts", label: "Discounts", numeric: true },
  { key: "consultation", label: "Avg consultation", numeric: true },
  { key: "waiting", label: "Avg wait", numeric: true },
];

const SORT_WORDS: Record<SortKey, string> = {
  doctorName: "name", patientsSeen: "patients", revenue: "revenue", doctorFees: "doctor fees",
  discounts: "discounts", consultation: "average consultation", waiting: "average wait",
};

const valueOf = (row: DoctorRow, key: SortKey): number | string => {
  if (key === "consultation") return row.consultation.minutes ?? -1;
  if (key === "waiting") return row.waiting.minutes ?? -1;
  return row[key];
};

export const sortRows = (rows: DoctorRow[], key: SortKey, direction: "asc" | "desc") =>
  [...rows].sort((a, b) => {
    const x = valueOf(a, key);
    const y = valueOf(b, key);
    const order = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
    return direction === "asc" ? order : -order;
  });

export default function DoctorPerformanceCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({ key: "revenue", direction: "desc" });
  const query = useDashboardCard("owner-doctors", period, () => dashboardService.ownerDoctors(period));

  const changeSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, direction: s.direction === "asc" ? "desc" : "asc" }
      : { key, direction: key === "doctorName" ? "asc" : "desc" }));

  return (
    <DashboardCard
      title="Doctor performance"
      icon={<BarChartIcon />}
      info={DEFINITIONS.doctorTable}
      query={query}
      action={query.data && query.data.rows.length > 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
          Sorted by {SORT_WORDS[sort.key]}, {sort.direction === "desc" ? "highest" : "lowest"} first · select a row for details
        </Typography>
      )}
      isEmpty={(d) => d.rows.length === 0}
      emptyTitle={`No doctor activity ${periodWords(period)}`}
      emptyText="Doctors appear here once they see patients or have paid bills."
    >
      {(d) => (
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ display: { sm: "none" }, mb: 1 }}>
            Sorted by {SORT_WORDS[sort.key]} · swipe for more columns →
          </Typography>
          <TableContainer sx={{ overflowX: "auto", overflowY: "hidden", mx: { xs: -2, sm: -3 } }}>
            <Table size="small" sx={{ minWidth: 760 }} aria-label="Doctor performance">
              <TableHead>
                <TableRow sx={{ "& th": { fontWeight: 600, color: "text.secondary", bgcolor: "#F8FAFC", py: 1.5 } }}>
                  {COLUMNS.map((c, i) => (
                    <TableCell key={c.key} align={c.numeric ? "right" : "left"} sx={i === 0 ? { pl: { xs: 2, sm: 3 } } : undefined}
                      sortDirection={sort.key === c.key ? sort.direction : false}>
                      <TableSortLabel active={sort.key === c.key} direction={sort.key === c.key ? sort.direction : "desc"}
                        onClick={() => changeSort(c.key)}>
                        {c.label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                  <TableCell sx={{ width: 40, pr: { xs: 2, sm: 3 } }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {sortRows(d.rows, sort.key, sort.direction).map((r) => (
                  <TableRow key={r.doctorId ?? r.doctorName} hover tabIndex={0}
                    onClick={() => openRecords({ kind: "visits", figure: "Doctor performance", doctorId: r.doctorId ?? undefined, doctorName: r.doctorName })}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); (e.currentTarget as HTMLElement).click(); } }}
                    aria-label={`${r.doctorName}: open their patients seen`}
                    sx={{ cursor: "pointer", "& td": { py: 1.75 } }}>
                    <TableCell sx={{ fontWeight: 600, pl: { xs: 2, sm: 3 } }}>{r.doctorName}</TableCell>
                    <TableCell align="right">{formatCount(r.patientsSeen)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 600 }}>{formatMoney(r.revenue)}</TableCell>
                    <TableCell align="right">{formatMoney(r.doctorFees)}</TableCell>
                    <TableCell align="right">{formatMoney(r.discounts)}</TableCell>
                    <TableCell align="right">{formatMinutes(r.consultation.minutes)}</TableCell>
                    <TableCell align="right">{formatMinutes(r.waiting.minutes)}</TableCell>
                    <TableCell sx={{ pr: { xs: 2, sm: 3 } }}><ChevronRightIcon sx={{ color: "text.secondary" }} /></TableCell>
                  </TableRow>
                ))}
                <TableRow sx={{ "& td": { fontWeight: 700, bgcolor: "#F8FAFC", py: 1.75 } }}>
                  <TableCell sx={{ pl: { xs: 2, sm: 3 } }}>All doctors</TableCell>
                  <TableCell align="right">{formatCount(d.totals.patientsSeen)}</TableCell>
                  <TableCell align="right">{formatMoney(d.totals.revenue)}</TableCell>
                  <TableCell align="right">{formatMoney(d.totals.doctorFees)}</TableCell>
                  <TableCell align="right">{formatMoney(d.totals.discounts)}</TableCell>
                  <TableCell align="right">{formatMinutes(d.totals.consultation.minutes)}</TableCell>
                  <TableCell align="right">{formatMinutes(d.totals.waiting.minutes)}</TableCell>
                  <TableCell />
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            The averages in the All doctors row are across all {formatCount(d.totals.patientsSeen)} patients, not an average of the doctors.
          </Typography>
        </Box>
      )}
    </DashboardCard>
  );
}
