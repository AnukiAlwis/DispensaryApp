import { Box, CircularProgress, Link, Typography } from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import dayjs from "dayjs";
import { DraftSaveStatus } from "../hooks/useConsultationDraft";

interface DraftStatusIndicatorProps {
  status: DraftSaveStatus;
  lastSavedAt: Date | null;
  onRetry: () => void;
}

export default function DraftStatusIndicator({ status, lastSavedAt, onRetry }: DraftStatusIndicatorProps) {
  if (status === "loading") return null;

  if (status === "error") {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "error.main" }} role="status">
        <ErrorOutlineIcon fontSize="small" />
        <Typography variant="body2" color="inherit">
          Not saved –{" "}
          <Link component="button" type="button" onClick={onRetry} underline="always" color="inherit">
            retry
          </Link>
        </Typography>
      </Box>
    );
  }

  if (status === "saving" || status === "dirty") {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "text.secondary" }} role="status">
        {status === "saving" && <CircularProgress size={14} color="inherit" />}
        <Typography variant="body2" color="inherit">
          {status === "saving" ? "Saving…" : "Unsaved changes…"}
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, color: "success.main" }} role="status">
      <CheckCircleOutlineIcon fontSize="small" />
      <Typography variant="body2" color="inherit">
        {lastSavedAt ? `Draft saved ${dayjs(lastSavedAt).format("HH:mm")}` : "Draft ready"}
      </Typography>
    </Box>
  );
}
