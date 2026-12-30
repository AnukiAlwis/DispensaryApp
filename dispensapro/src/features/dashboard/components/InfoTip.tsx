import { IconButton, Tooltip } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

interface InfoTipProps {
  /** What the figure is called, for screen readers: "How Revenue is worked out". */
  label: string;
  text: string;
}

/** One short definition. Opens on hover, keyboard focus or tap. */
export default function InfoTip({ label, text }: InfoTipProps) {
  return (
    <Tooltip title={text} arrow enterTouchDelay={0} leaveTouchDelay={6000} describeChild>
      <IconButton
        size="small"
        aria-label={`How ${label} is worked out`}
        sx={{ p: 0.25, ml: 0.5, color: "text.secondary" }}
        onClick={(e) => e.stopPropagation()}
      >
        <InfoOutlinedIcon sx={{ fontSize: 16 }} />
      </IconButton>
    </Tooltip>
  );
}
