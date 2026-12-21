import { useEffect } from "react";
import { Box, Grid, Stack, Tab, Tabs, Typography } from "@mui/material";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import { useSearchParams } from "react-router-dom";
import { useHasPermission } from "../../../hooks/usePermissions";
import { DashboardTab, PeriodKey } from "../types";
import { paramFromPeriod, periodFromParam } from "../utils/periodLabels";
import { useDashboardCard } from "../hooks/useDashboardCard";
import { dashboardService } from "../services/dashboardService";
import PeriodSelector from "../components/PeriodSelector";
import { RecordsProvider } from "../components/RecordsDrawer";
import QueueNowCard from "../components/doctor/QueueNowCard";
import PatientsCard from "../components/doctor/PatientsCard";
import MyMoneyCard from "../components/doctor/MyMoneyCard";
import UnfinishedWorkCard from "../components/doctor/UnfinishedWorkCard";
import ClinicalCard from "../components/doctor/ClinicalCard";
import OwnerMoneyCard from "../components/owner/OwnerMoneyCard";
import RevenueChartCard from "../components/owner/RevenueChartCard";
import PatientFlowCard from "../components/owner/PatientFlowCard";
import DoctorPerformanceCard from "../components/owner/DoctorPerformanceCard";

export const DOCTOR_PERMISSION = "DASHBOARD_DOCTOR_VIEW";
export const OWNER_PERMISSION = "DASHBOARD_OWNER_VIEW";

/**
 * My day (the doctor's own figures) and Clinic (the whole clinic). Which tabs show depends on the
 * user's permissions; a doctor who owns the clinic sees both, My day first. The tab and period live in
 * the address bar, so switching tabs keeps the period and a reload keeps the view.
 */
export default function DashboardPage() {
  const canSeeMyDay = useHasPermission(DOCTOR_PERMISSION);
  const canSeeClinic = useHasPermission(OWNER_PERMISSION);
  const [params, setParams] = useSearchParams();

  const tabs: { key: DashboardTab; label: string }[] = [
    ...(canSeeMyDay ? [{ key: "my-day" as const, label: "My day" }] : []),
    ...(canSeeClinic ? [{ key: "clinic" as const, label: "Clinic" }] : []),
  ];
  const requested = params.get("tab") as DashboardTab | null;
  const tab: DashboardTab | undefined = tabs.find((t) => t.key === requested)?.key ?? tabs[0]?.key;
  const period: PeriodKey = periodFromParam(params.get("period"));

  const update = (next: { tab?: DashboardTab; period?: PeriodKey }) => {
    const p = new URLSearchParams(params);
    p.set("tab", next.tab ?? tab ?? "my-day");
    p.set("period", paramFromPeriod(next.period ?? period));
    setParams(p, { replace: true });
  };

  // Keep the address bar showing what is on screen (for example after an unknown tab name)
  useEffect(() => {
    if (tab && (params.get("tab") !== tab || params.get("period") !== paramFromPeriod(period))) {
      update({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, period]);

  // The selected dates come from the server with the first card of the tab (same request, shared)
  const myDayDates = useDashboardCard("doctor-activity", period, () => dashboardService.doctorActivity(period),
    { enabled: tab === "my-day" });
  const clinicDates = useDashboardCard("owner-money", period, () => dashboardService.ownerMoney(period),
    { enabled: tab === "clinic" });
  const dates = (tab === "my-day" ? myDayDates.data?.period : clinicDates.data?.period) ?? null;

  if (!tab) {
    return <Typography sx={{ p: 3 }}>You don't have access to a dashboard.</Typography>;
  }

  return (
    <RecordsProvider period={period}>
      <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1600, mx: "auto" }}>
        <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", md: "flex-start" }} gap={2} sx={{ mb: 3 }}>
          <Box>
            <Typography variant="h4" component="h1" sx={{ fontWeight: 700, fontSize: { xs: 26, md: 32 } }}>Dashboard</Typography>
            {tabs.length > 1 ? (
              <Tabs value={tab} onChange={(_, t: DashboardTab) => update({ tab: t })} sx={{ mt: 1 }}
                variant="standard" aria-label="Dashboard tabs">
                {tabs.map((t) => <Tab key={t.key} value={t.key} label={t.label} sx={{ textTransform: "none", fontSize: 17, fontWeight: 600 }} />)}
              </Tabs>
            ) : (
              <Typography variant="h6" component="p" sx={{ mt: 1, fontWeight: 600, color: "primary.main" }}>{tabs[0].label}</Typography>
            )}
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 1, color: "text.secondary" }}>
              {tab === "my-day" ? <PersonOutlineIcon fontSize="small" /> : <PeopleOutlineIcon fontSize="small" />}
              <Typography variant="body2">{tab === "my-day" ? "Only your patients" : "All doctors"}</Typography>
            </Stack>
          </Box>
          <PeriodSelector value={period} onChange={(p) => update({ period: p })} dates={dates} />
        </Stack>

        {tab === "my-day" ? (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6, lg: 4 }}><QueueNowCard /></Grid>
            <Grid size={{ xs: 12, md: 6, lg: 4 }}><PatientsCard period={period} /></Grid>
            <Grid size={{ xs: 12, md: 6, lg: 4 }}><MyMoneyCard period={period} /></Grid>
            <Grid size={{ xs: 12, md: 6, lg: 4 }}><UnfinishedWorkCard /></Grid>
            <Grid size={{ xs: 12, lg: 8 }}><ClinicalCard period={period} /></Grid>
          </Grid>
        ) : (
          <Grid container spacing={3}>
            <Grid size={12}><OwnerMoneyCard period={period} /></Grid>
            <Grid size={12}><RevenueChartCard period={period} /></Grid>
            <Grid size={12}><PatientFlowCard period={period} /></Grid>
            <Grid size={12}><DoctorPerformanceCard period={period} /></Grid>
          </Grid>
        )}
      </Box>
    </RecordsProvider>
  );
}
