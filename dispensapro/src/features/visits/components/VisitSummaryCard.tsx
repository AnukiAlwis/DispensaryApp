import { Box, Typography, Button, Stack, Divider } from "@mui/material";
import StatusChip from "../../../components/StatusChip";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import FrontHandIcon from "@mui/icons-material/FrontHand";

interface VisitSummaryCardProps {
  time: string;
  doctorName: string;
  /** The visit's own status (OPEN, CLOSED, CANCELLED). */
  status: string;
  /** From the visit's queue entry; null for an older visit that has no queue entry. */
  queueNumber?: number | null;
  queueStatus?: string | null;
  onOpenVisit?: () => void;
  onCheckIn?: () => void;
  canCheckIn?: boolean;
}

export default function VisitSummaryCard({
  time,
  doctorName,
  status,
  queueNumber,
  queueStatus,
  onOpenVisit,
  onCheckIn,
  canCheckIn = true,
}: VisitSummaryCardProps) {
  // Checked in is a queue status; a visit with no queue entry can't be checked in from here
  const isCheckedIn = queueStatus ? queueStatus !== "BOOKED" : true;

  return (
    <Box
      sx={{
        p: 2.5,
        borderRadius: 3,
        border: "1px solid #E5E9F0",
        bgcolor: "background.paper",
        display: "flex",
        flexDirection: { xs: "column", md: "row" },
        alignItems: { xs: "stretch", md: "center" },
        justifyContent: "space-between",
        gap: 2,
      }}
    >
      <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" flex={1}>
        <Box minWidth={100}>
          <Typography variant="caption" color="text.secondary" display="block" mb={0.25}>
            Time
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            {time}
          </Typography>
        </Box>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" } }} />
        <Box minWidth={140}>
          <Typography variant="caption" color="text.secondary" display="block" mb={0.25}>
            Doctor
          </Typography>
          <Typography variant="body1" fontWeight={600}>
            Dr. {doctorName}
          </Typography>
        </Box>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" } }} />
        <Box minWidth={100}>
          <Typography variant="caption" color="text.secondary" display="block" mb={0.25}>
            Visit status
          </Typography>
          <StatusChip status={status} />
        </Box>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" } }} />
        <Box minWidth={70}>
          <Typography variant="caption" color="text.secondary" display="block" mb={0.25}>
            Queue no
          </Typography>
          <Typography variant="body1" fontWeight={600} data-testid="queue-number">
            {queueNumber ?? "-"}
          </Typography>
        </Box>
        <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", md: "block" } }} />
        <Box minWidth={120}>
          <Typography variant="caption" color="text.secondary" display="block" mb={0.25}>
            Queue status
          </Typography>
          {queueStatus ? (
            <StatusChip status={queueStatus} />
          ) : (
            <Typography variant="body1" fontWeight={600} data-testid="queue-status-empty">-</Typography>
          )}
        </Box>
      </Stack>

      <Stack
        direction="row"
        spacing={1.5}
        alignItems="center"
        justifyContent={{ xs: "flex-start", md: "flex-end" }}
        flexWrap="wrap"
      >
        {canCheckIn && onCheckIn && !isCheckedIn && (
          <Button variant="outlined" size="small" startIcon={<FrontHandIcon />} onClick={onCheckIn}>
            Check-In Now
          </Button>
        )}
        {onOpenVisit && (
          <Button variant="contained" size="small" startIcon={<OpenInNewIcon />} onClick={onOpenVisit}>
            Open Visit
          </Button>
        )}
      </Stack>
    </Box>
  );
}
