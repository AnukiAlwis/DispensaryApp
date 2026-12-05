import { Box, Button, Typography } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

interface TabPanelFooterProps {
  /** 1-based current step. */
  step: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}

export default function TabPanelFooter({ step, total, onPrevious, onNext }: TabPanelFooterProps) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
        mt: 3,
        pt: 2,
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      <Button
        variant="outlined"
        startIcon={<ChevronLeftIcon />}
        onClick={onPrevious}
        disabled={step <= 1}
        sx={{ textTransform: "none" }}
      >
        Previous
      </Button>
      <Typography variant="body2" color="text.secondary" aria-live="polite">
        Step {step} of {total}
      </Typography>
      <Button
        variant="outlined"
        endIcon={<ChevronRightIcon />}
        onClick={onNext}
        disabled={step >= total}
        sx={{ textTransform: "none" }}
      >
        Next
      </Button>
    </Box>
  );
}
