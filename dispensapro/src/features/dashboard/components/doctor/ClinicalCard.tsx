import { Box, ButtonBase, Grid, Stack, Typography } from "@mui/material";
import MonitorHeartOutlinedIcon from "@mui/icons-material/MonitorHeartOutlined";
import DashboardCard from "../DashboardCard";
import InfoTip from "../InfoTip";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey } from "../../types";
import { formatCount, periodWords } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

export const NEW_COLOR = "#F59E0B";
export const RETURNING_COLOR = "#0D47A1";

/** "3 new · 9 returning" with a two-colour bar and a legend. */
export function NewVsReturning({ newPatients, returning, onOpen, footnote, info }: {
  newPatients: number; returning: number; onOpen?: () => void; footnote?: string; info: string;
}) {
  const total = newPatients + returning;
  const body = (
    <Box sx={{ width: "100%", textAlign: "left" }}>
      <Typography sx={{ fontSize: 24, fontWeight: 700, my: 0.5 }}>
        {formatCount(newPatients)} new · {formatCount(returning)} returning
      </Typography>
      {total > 0 && (
        <Box sx={{ display: "flex", height: 10, borderRadius: 999, overflow: "hidden", my: 1 }} aria-hidden>
          <Box sx={{ width: `${(newPatients / total) * 100}%`, bgcolor: NEW_COLOR }} />
          <Box sx={{ width: `${(returning / total) * 100}%`, bgcolor: RETURNING_COLOR }} />
        </Box>
      )}
      <Stack direction="row" gap={2} flexWrap="wrap">
        <Stack direction="row" alignItems="center" gap={0.75}><Box sx={{ width: 10, height: 10, bgcolor: NEW_COLOR, borderRadius: 0.5 }} /><Typography variant="body2" color="text.secondary">New (first visit)</Typography></Stack>
        <Stack direction="row" alignItems="center" gap={0.75}><Box sx={{ width: 10, height: 10, bgcolor: RETURNING_COLOR, borderRadius: 0.5 }} /><Typography variant="body2" color="text.secondary">Returning</Typography></Stack>
      </Stack>
      {footnote && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{footnote}</Typography>}
    </Box>
  );
  return (
    <Box>
      <Stack direction="row" alignItems="center">
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>New vs returning</Typography>
        <InfoTip label="New vs returning" text={info} />
      </Stack>
      {onOpen ? (
        <ButtonBase onClick={onOpen} aria-label="New vs returning: open the patients behind this number"
          sx={{ display: "block", width: "100%", borderRadius: 2, p: 0.5, m: -0.5, "&:hover": { bgcolor: "rgba(13,71,161,0.04)" } }}>
          {body}
        </ButtonBase>
      ) : body}
    </Box>
  );
}

export default function ClinicalCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const query = useDashboardCard("doctor-clinical", period, () => dashboardService.doctorClinical(period));
  return (
    <DashboardCard title="Clinical picture" icon={<MonitorHeartOutlinedIcon />} query={query}>
      {(c) => {
        const most = c.topDiagnoses[0]?.count ?? 1;
        return (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Stack direction="row" alignItems="center" flexWrap="wrap">
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>Top 5 diagnoses</Typography>
                <InfoTip label="Top 5 diagnoses" text={DEFINITIONS.topDiagnoses} />
                <Typography variant="body2" color="text.secondary">· number of times recorded</Typography>
              </Stack>
              {c.topDiagnoses.length === 0 ? (
                <Typography color="text.secondary" sx={{ mt: 2 }}>
                  No completed consultations with a diagnosis {periodWords(period)}.
                </Typography>
              ) : (
                <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, mt: 1.5 }} aria-label="Top 5 diagnoses">
                  {c.topDiagnoses.map((d) => (
                    <Box component="li" key={d.name}
                      sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr 32px", sm: "160px 1fr 40px" }, alignItems: "center", gap: 1.5, py: 0.75 }}>
                      <Typography noWrap title={d.name}>{d.name}</Typography>
                      <Box sx={{ height: 12, borderRadius: 999, bgcolor: "#EEF2F7", overflow: "hidden" }} aria-hidden>
                        <Box sx={{ width: `${(d.count / most) * 100}%`, height: "100%", bgcolor: "#0D47A1", borderRadius: 999 }} />
                      </Box>
                      <Typography sx={{ fontWeight: 600, textAlign: "right" }} aria-label={`${d.count} times`}>{d.count}</Typography>
                    </Box>
                  ))}
                </Box>
              )}
              {c.completedConsultations > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  From {formatCount(c.completedConsultations)} completed consultation{c.completedConsultations === 1 ? "" : "s"}.
                </Typography>
              )}
            </Grid>
            <Grid size={{ xs: 12, md: 5 }} sx={{ borderLeft: { md: "1px solid #E2E8F0" }, pl: { md: 3 } }}>
              <NewVsReturning
                newPatients={c.newPatients}
                returning={c.returningPatients}
                info={DEFINITIONS.newVsReturningMine}
                footnote={`Of the ${formatCount(c.patientsSeen)} patient${c.patientsSeen === 1 ? "" : "s"} you saw ${periodWords(period)}.`}
                onOpen={() => openRecords({ kind: "doctorVisits", figure: "New vs returning" })}
              />
            </Grid>
          </Grid>
        );
      }}
    </DashboardCard>
  );
}
