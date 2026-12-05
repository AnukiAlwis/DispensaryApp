import { ReactNode } from "react";
import { Box } from "@mui/material";
import { useContainerWidth } from "../../hooks/useContainerWidth";

/** Content width (px) at and above which the right column sits beside the left one. */
export const WORKSPACE_BREAKPOINT = 1100;
const RIGHT_COLUMN_WIDTH = 380;

interface ConsultationWorkspaceProps {
  left: ReactNode;
  right: ReactNode;
}

/**
 * Two-column consultation layout. Collapses to a single column (right column below the left)
 * when the workspace's own content width drops below the breakpoint.
 */
export default function ConsultationWorkspace({ left, right }: ConsultationWorkspaceProps) {
  const [ref, width] = useContainerWidth<HTMLDivElement>();
  // Until measured (or without ResizeObserver) assume the wide layout.
  const wide = width === null || width >= WORKSPACE_BREAKPOINT;

  return (
    <Box
      ref={ref}
      data-testid="consultation-workspace"
      data-layout={wide ? "wide" : "narrow"}
      sx={{
        display: "grid",
        gap: 3,
        alignItems: "start",
        gridTemplateColumns: wide ? `minmax(0, 1fr) ${RIGHT_COLUMN_WIDTH}px` : "minmax(0, 1fr)",
      }}
    >
      <Box sx={{ minWidth: 0 }}>{left}</Box>
      <Box sx={{ minWidth: 0 }}>{right}</Box>
    </Box>
  );
}
