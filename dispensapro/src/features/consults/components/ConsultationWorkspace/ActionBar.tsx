import { Box, Button, Typography } from "@mui/material";
import PrintOutlinedIcon from "@mui/icons-material/PrintOutlined";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import SendIcon from "@mui/icons-material/Send";

interface ActionBarProps {
  onPrint: () => void;
  onSaveDraft: () => void;
  onComplete: () => void;
  /** Why Complete is blocked (from getCompleteBlockReason), or null when it is allowed. */
  completeBlockReason: string | null;
  /** Disables Print and Save draft too (e.g. while loading or while a cascade runs). */
  disabled?: boolean;
}

export default function ActionBar({
  onPrint,
  onSaveDraft,
  onComplete,
  completeBlockReason,
  disabled = false,
}: ActionBarProps) {
  return (
    <Box sx={{ mt: 3 }}>
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Button
          variant="outlined"
          size="large"
          startIcon={<PrintOutlinedIcon />}
          onClick={onPrint}
          disabled={disabled}
          sx={{ px: 3, py: 1.5, textTransform: "none", fontWeight: 600 }}
        >
          Print
        </Button>
        <Button
          variant="outlined"
          size="large"
          startIcon={<SaveOutlinedIcon />}
          onClick={onSaveDraft}
          disabled={disabled}
          sx={{ px: 3, py: 1.5, textTransform: "none", fontWeight: 600 }}
        >
          Save draft
        </Button>
        <Button
          variant="contained"
          size="large"
          color="success"
          startIcon={<SendIcon />}
          onClick={onComplete}
          disabled={completeBlockReason !== null}
          sx={{ px: 4, py: 1.5, fontSize: "1rem", fontWeight: 600, textTransform: "none", boxShadow: 2 }}
        >
          Complete consultation
        </Button>
      </Box>
      {completeBlockReason && (
        <Typography
          variant="body2"
          color="text.secondary"
          role="status"
          sx={{ textAlign: "center", mt: 1.5 }}
        >
          {completeBlockReason}
        </Typography>
      )}
    </Box>
  );
}
