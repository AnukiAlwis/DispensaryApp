import { Box, Button, Stack, Typography } from "@mui/material";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import dayjs from "dayjs";
import { useNavigate } from "react-router-dom";
import DashboardCard from "../DashboardCard";
import { useDashboardCard } from "../../hooks/useDashboardCard";
import { dashboardService } from "../../services/dashboardService";
import { DEFINITIONS } from "../../definitions";
import { formatMinutes } from "../../utils/format";
import { useHasPermission } from "../../../../hooks/usePermissions";

/** The doctor's queue right now, whatever period is selected. Refreshes every minute. */
export default function QueueNowCard() {
  const navigate = useNavigate();
  const canStart = useHasPermission("CONSULT_CREATE");
  const query = useDashboardCard("doctor-queue", null, dashboardService.doctorQueue, { live: true });

  return (
    <DashboardCard
      title="Queue now"
      icon={<PeopleAltOutlinedIcon />}
      info={DEFINITIONS.queueNow}
      query={query}
      action={query.data && (
        <Stack direction="row" alignItems="center" gap={0.75} sx={{ color: "#16A34A" }}>
          <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#16A34A" }} />
          <Typography variant="body2" sx={{ fontWeight: 600 }}>Live · {dayjs(query.data.now).format("HH:mm")}</Typography>
        </Stack>
      )}
      isEmpty={(q) => q.waiting === 0 && !q.inConsultation}
      emptyIcon={<Box sx={{ width: 56, height: 56, borderRadius: "50%", bgcolor: "#F1F5F9", display: "grid", placeItems: "center" }}><PersonOutlineIcon /></Box>}
      emptyTitle="No one waiting"
      emptyText="New check-ins appear here."
    >
      {(q) => (
        <Stack gap={2}>
          {q.inConsultation ? (
            <>
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: "#0D47A1", color: "#fff" }}>
                <Typography variant="overline" sx={{ fontWeight: 700, letterSpacing: "0.08em", opacity: 0.9 }}>In consultation</Typography>
                <Typography sx={{ fontWeight: 700, fontSize: 18 }}>
                  With {q.inConsultation.patientName} for {formatMinutes(q.inConsultation.minutes)}
                </Typography>
              </Box>
              <Typography color="text.secondary">
                {q.waiting === 0 ? "No one waiting after this"
                  : `${q.waiting} waiting after this · longest wait ${formatMinutes(q.longestWaitMinutes)}`}
              </Typography>
              <Button variant="contained" size="large" onClick={() => navigate("/consults")}>Resume</Button>
            </>
          ) : (
            <>
              <Stack direction="row" alignItems="baseline" gap={1.5} flexWrap="wrap">
                <Typography sx={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>{q.waiting}</Typography>
                <Typography sx={{ fontSize: 20 }}>waiting</Typography>
                {q.longestWaitMinutes !== null && (
                  <Box sx={{ px: 1.5, py: 0.5, borderRadius: 999, bgcolor: "#FEF3C7", color: "#92400E", fontWeight: 600 }}>
                    Longest wait {formatMinutes(q.longestWaitMinutes)}
                  </Box>
                )}
              </Stack>
              {q.next && (
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: "#E8F0FE" }}>
                  <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 700, letterSpacing: "0.08em" }}>Next patient</Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: 18 }}>
                    {q.next.queueNumber !== null ? `#${q.next.queueNumber} ` : ""}{q.next.patientName}
                  </Typography>
                  <Typography color="text.secondary">waiting {formatMinutes(q.next.minutes)}</Typography>
                </Box>
              )}
              {q.next && canStart && (
                <Button variant="contained" size="large"
                  onClick={() => navigate(`/consults?start=${encodeURIComponent(q.next!.queueId)}`)}>
                  Start consultation
                </Button>
              )}
            </>
          )}
        </Stack>
      )}
    </DashboardCard>
  );
}
