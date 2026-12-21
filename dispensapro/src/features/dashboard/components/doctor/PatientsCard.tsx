import { Divider, Stack } from "@mui/material";
import MedicalServicesOutlinedIcon from "@mui/icons-material/MedicalServicesOutlined";
import DashboardCard from "../DashboardCard";
import Figure from "../Figure";
import ComparisonChip from "../ComparisonChip";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { PeriodKey } from "../../types";
import { averageOf, formatCount, formatMinutes, periodWords } from "../../utils/format";
import { useOpenRecords } from "../RecordsDrawer";

export default function PatientsCard({ period }: { period: PeriodKey }) {
  const openRecords = useOpenRecords();
  const query = useDashboardCard("doctor-activity", period, () => dashboardService.doctorActivity(period));
  return (
    <DashboardCard title="Patients" icon={<MedicalServicesOutlinedIcon />} query={query}>
      {(a) => (
        <Stack gap={2} divider={<Divider flexItem />}>
          <Figure
            label="Patients seen"
            info={DEFINITIONS.patientsSeenMine}
            value={formatCount(a.patientsSeen)}
            size="large"
            note={a.patientsSeen === 0 ? `No patients seen ${periodWords(period)}` : undefined}
            comparison={<ComparisonChip comparison={a.patientsSeenChange} period={a.period} better="up" />}
            onOpen={() => openRecords({ kind: "doctorVisits", figure: "Patients seen" })}
          />
          <Figure
            label="Average consultation time"
            info={DEFINITIONS.consultationTime}
            value={formatMinutes(a.consultation.minutes)}
            note={a.consultation.count > 0 ? averageOf(a.consultation.count, "patient") : "No patients with both times yet"}
            onOpen={() => openRecords({ kind: "doctorVisits", figure: "Average consultation time" })}
          />
        </Stack>
      )}
    </DashboardCard>
  );
}
