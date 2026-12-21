import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import CheckIcon from "@mui/icons-material/Check";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useNavigate } from "react-router-dom";
import DashboardCard from "../DashboardCard";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { UnfinishedItem } from "../../types";
import { sinceText } from "../../utils/since";

const describe = (item: UnfinishedItem) => {
  if (item.kind === "BILL_NOT_CALCULATED") return `Bill not calculated · ${sinceText(item.since)}`;
  if (item.inConsultationNow) return "In consultation now · not completed";
  return `Consultation started ${sinceText(item.since)} · not completed`;
};

/** Work the doctor started and didn't finish, whatever period is selected. */
export default function UnfinishedWorkCard() {
  const navigate = useNavigate();
  const query = useDashboardCard("doctor-unfinished", null, dashboardService.doctorUnfinished, { live: true });

  // The consultation in progress opens in the workspace; anything older opens the patient's visits
  const open = (item: UnfinishedItem) =>
    navigate(item.inConsultationNow ? "/consults" : `/visits?patientId=${encodeURIComponent(item.patientId)}`);

  return (
    <DashboardCard
      title="Unfinished work"
      icon={<AssignmentOutlinedIcon />}
      info={DEFINITIONS.unfinished}
      query={query}
      action={query.data && query.data.items.length > 0 && (
        <Box sx={{ minWidth: 28, px: 1, py: 0.25, borderRadius: 999, bgcolor: "#FEF3C7", color: "#92400E",
          fontWeight: 700, textAlign: "center" }} aria-label={`${query.data.items.length} unfinished`}>
          {query.data.items.length}
        </Box>
      )}
    >
      {(u) => u.items.length === 0 ? (
        <Stack direction="row" alignItems="center" gap={1.5} sx={{ py: 1 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: "50%", bgcolor: "#DCFCE7", color: "#16A34A", display: "grid", placeItems: "center" }}>
            <CheckIcon fontSize="small" />
          </Box>
          <Typography sx={{ fontWeight: 600 }}>All caught up</Typography>
        </Stack>
      ) : (
        <Stack gap={1.5}>
          <Typography variant="body2" color="text.secondary" sx={{ mt: -1.5 }}>Oldest first</Typography>
          {u.items.map((item) => (
            <ButtonBase key={item.visitId} onClick={() => open(item)}
              sx={{ display: "flex", justifyContent: "space-between", textAlign: "left", gap: 1.5, p: 1.5,
                border: "1px solid #E2E8F0", borderRadius: 2, "&:hover": { bgcolor: "#F8FAFC" },
                "&:focus-visible": { boxShadow: "0 0 0 2px #93C5FD" } }}>
              <Stack direction="row" alignItems="center" gap={1.5}>
                <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "50%", bgcolor: "#FEF3C7", color: "#B45309",
                  display: { xs: "none", sm: "grid" }, placeItems: "center" }}>
                  {item.kind === "BILL_NOT_CALCULATED" ? <ReceiptLongOutlinedIcon fontSize="small" /> : <ScheduleIcon fontSize="small" />}
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 600 }}>{item.patientName}</Typography>
                  <Typography variant="body2" color="text.secondary">{describe(item)}</Typography>
                </Box>
              </Stack>
              <ChevronRightIcon sx={{ color: "text.secondary" }} />
            </ButtonBase>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
}
