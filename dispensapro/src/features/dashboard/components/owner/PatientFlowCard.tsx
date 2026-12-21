import { Box, Divider, Grid, Typography } from "@mui/material";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import dayjs from "dayjs";
import DashboardCard from "../DashboardCard";
import Figure from "../Figure";
import ComparisonChip from "../ComparisonChip";
import InfoTip from "../InfoTip";
import BusyHoursStrip from "./BusyHoursStrip";
import { PatientsBarChart } from "../charts";
import { NewVsReturning } from "../doctor/ClinicalCard";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey } from "../../types";
import { averageOf, formatCount, formatMinutes, periodWords } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

export default function PatientFlowCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const query = useDashboardCard("owner-flow", period, () => dashboardService.ownerFlow(period));
  const visits = (figure: string) => () => openRecords({ kind: "visits", figure });

  return (
    <DashboardCard title="Patient flow" icon={<PeopleAltOutlinedIcon />} query={query}>
      {(f) => {
        const hourly = f.bucket === "HOUR";
        const labels = f.patientsPerBucket.map((p) => (hourly ? String(p.hour).padStart(2, "0") : dayjs(p.date).format("D")));
        const sundays = f.patientsPerBucket.map((p) => !hourly && dayjs(p.date).day() === 0);
        return (
          <Box>
            <Grid container spacing={3}>
              <Grid size={{ xs: 6, md: 3 }}>
                <Figure label="Patients seen" info={DEFINITIONS.patientsSeen} value={formatCount(f.patientsSeen)}
                  note={f.patientsSeen === 0 ? `No patients seen ${periodWords(period)}` : undefined}
                  comparison={<ComparisonChip comparison={f.patientsSeenChange} period={f.period} better="up" />}
                  onOpen={visits("Patients seen")} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }} sx={{ order: { xs: 3, md: 2 } }}>
                <NewVsReturning newPatients={f.newPatients} returning={f.returningPatients}
                  info={DEFINITIONS.newVsReturning} onOpen={visits("New vs returning")} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }} sx={{ order: { xs: 2, md: 3 } }}>
                <Figure label="Average waiting time" info={DEFINITIONS.waitingTime} value={formatMinutes(f.waiting.minutes)}
                  note={f.waiting.count > 0 ? averageOf(f.waiting.count, "patient") : "No patients with both times yet"}
                  comparison={<ComparisonChip comparison={f.waitingChange} period={f.period} better="down" unit="minutes" />}
                  onOpen={visits("Average waiting time")} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }} sx={{ order: 4 }}>
                <Figure label="No-shows" info={DEFINITIONS.noShows} value={formatCount(f.noShows)}
                  note="booked, never checked in"
                  onOpen={() => openRecords({ kind: "noShows", figure: "No-shows" })} />
              </Grid>
            </Grid>

            <Divider sx={{ my: 3 }} />

            <Grid container spacing={4}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <Typography sx={{ fontWeight: 600 }}>Patients per {hourly ? "hour" : "day"}</Typography>
                  <InfoTip label={`Patients per ${hourly ? "hour" : "day"}`} text={DEFINITIONS.patientsPerDay} />
                </Box>
                {f.patientsSeen === 0 ? (
                  <Typography color="text.secondary" sx={{ py: 4 }}>No patients seen {periodWords(period)}.</Typography>
                ) : (
                  <>
                    <PatientsBarChart labels={labels} counts={f.patientsPerBucket.map((p) => p.count)} lighter={sundays} />
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
                      {hourly ? "Hour of the day (when served)" : `Day of month${sundays.some(Boolean) ? " · lighter bars are Sundays" : ""}`}
                    </Typography>
                  </>
                )}
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <BusyHoursStrip counts={f.checkInsByHour} />
              </Grid>
            </Grid>
          </Box>
        );
      }}
    </DashboardCard>
  );
}
