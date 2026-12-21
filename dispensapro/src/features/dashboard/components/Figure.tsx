import { ReactNode } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import InfoTip from "./InfoTip";

interface FigureProps {
  label: string;
  info?: string;
  value: ReactNode;
  /** Small text before the value, for example "LKR". */
  prefix?: string;
  /** A one-line note under the value, for example "average of 12 patients". */
  note?: ReactNode;
  comparison?: ReactNode;
  /** Opens the records behind the figure. */
  onOpen?: () => void;
  size?: "large" | "medium" | "small";
}

const SIZES = { large: 40, medium: 30, small: 22 };

/** A labelled figure with its definition, note and comparison. Clicking it opens the records behind it. */
export default function Figure({ label, info, value, prefix, note, comparison, onOpen, size = "medium" }: FigureProps) {
  const body = (
    <Box sx={{ textAlign: "left", width: "100%" }}>
      <Typography variant="body2" color="text.secondary" component="div" sx={{ fontWeight: 500 }}>
        {label}
      </Typography>
      <Typography component="div" sx={{ fontSize: SIZES[size], fontWeight: 700, lineHeight: 1.25, my: 0.5 }}>
        {prefix && <Box component="span" sx={{ fontSize: "0.5em", fontWeight: 500, mr: 0.75, color: "text.secondary" }}>{prefix}</Box>}
        {value}
      </Typography>
      {note && <Typography variant="body2" color="text.secondary" component="div">{note}</Typography>}
    </Box>
  );

  return (
    <Stack gap={0.75}>
      <Box sx={{ position: "relative" }}>
        {onOpen ? (
          <ButtonBase
            onClick={onOpen}
            aria-label={`${label}: open the records behind this number`}
            sx={{ display: "block", width: "100%", borderRadius: 2, p: 0.5, m: -0.5,
              "&:hover": { bgcolor: "rgba(13,71,161,0.04)" }, "&:focus-visible": { boxShadow: "0 0 0 2px #93C5FD" } }}
          >
            {body}
          </ButtonBase>
        ) : body}
        {info && (
          <Box sx={{ position: "absolute", top: -2, left: 0, pointerEvents: "none", display: "flex" }}>
            <Typography variant="body2" component="span" sx={{ visibility: "hidden", fontWeight: 500 }}>{label}</Typography>
            <Box sx={{ pointerEvents: "auto", mt: "-2px" }}><InfoTip label={label} text={info} /></Box>
          </Box>
        )}
      </Box>
      {comparison}
    </Stack>
  );
}
