import { KeyboardEvent, ReactNode, useRef } from "react";
import { Box, Typography } from "@mui/material";

export interface ConsultationTabDef {
  id: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
}

interface ConsultationTabsProps {
  tabs: ConsultationTabDef[];
  activeIndex: number;
  onChange: (index: number) => void;
  /** Rendered inside the panel, below the tab content (e.g. the step footer). */
  footer?: ReactNode;
}

const tabId = (id: string) => `consult-tab-${id}`;
const panelId = (id: string) => `consult-panel-${id}`;

/**
 * Folder-style tabs: rounded-top tabs on a shared baseline, the active one open at the bottom so
 * it joins the panel. Tabs are free views (not steps) and every panel stays mounted, only hidden,
 * so typed content and local state survive switching.
 */
export default function ConsultationTabs({ tabs, activeIndex, onChange, footer }: ConsultationTabsProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const select = (index: number, focus = false) => {
    onChange(index);
    if (focus) tabRefs.current[index]?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next !== null) {
      e.preventDefault();
      select(next, true);
    }
  };

  return (
    <Box>
      <Box
        role="tablist"
        aria-label="Current consultation sections"
        // overflowX: auto turns overflowY into auto as well, so the row itself (not each tab) overlaps
        // the panel by 1px; a negative margin on the tabs would overflow the row and add a vertical scrollbar.
        sx={{
          display: "flex",
          gap: 0.5,
          overflowX: "auto",
          overflowY: "hidden",
          px: 0.5,
          mb: "-1px",
          position: "relative",
          zIndex: 1,
        }}
      >
        {tabs.map((tab, index) => {
          const active = index === activeIndex;
          return (
            <Box
              component="button"
              type="button"
              key={tab.id}
              ref={(el: HTMLButtonElement | null) => {
                tabRefs.current[index] = el;
              }}
              role="tab"
              id={tabId(tab.id)}
              aria-selected={active}
              aria-controls={panelId(tab.id)}
              tabIndex={active ? 0 : -1}
              onClick={() => select(index)}
              onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => handleKeyDown(e, index)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                px: 2,
                py: 1.25,
                flexShrink: 0,
                cursor: "pointer",
                font: "inherit",
                fontSize: "0.9rem",
                fontWeight: active ? 600 : 500,
                whiteSpace: "nowrap",
                border: "1px solid",
                borderColor: active ? "primary.main" : "divider",
                borderBottom: "none",
                borderRadius: "10px 10px 0 0",
                // The active tab sits on the panel surface and overlaps its top border, so it joins it.
                bgcolor: active ? "background.paper" : "action.hover",
                color: active ? "primary.dark" : "text.secondary",
                pb: active ? "calc(10px + 1px)" : 1.25,
                "&:hover": { color: "primary.dark" },
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <Box
                component="span"
                aria-hidden
                sx={{
                  width: 22,
                  height: 22,
                  borderRadius: "50%",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  bgcolor: active ? "primary.main" : "action.disabledBackground",
                  color: active ? "primary.contrastText" : "text.secondary",
                }}
              >
                {index + 1}
              </Box>
              <Box component="span" aria-hidden sx={{ display: "inline-flex", "& svg": { fontSize: 20 } }}>
                {tab.icon}
              </Box>
              <Typography component="span" variant="inherit">
                {tab.label}
              </Typography>
            </Box>
          );
        })}
      </Box>

      <Box
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "0 12px 12px 12px",
          bgcolor: "background.paper",
          p: { xs: 2, sm: 3 },
        }}
      >
        {tabs.map((tab, index) => (
          <Box
            key={tab.id}
            role="tabpanel"
            id={panelId(tab.id)}
            aria-labelledby={tabId(tab.id)}
            hidden={index !== activeIndex}
            sx={{ display: index === activeIndex ? "block" : "none" }}
          >
            {tab.content}
          </Box>
        ))}
        {footer}
      </Box>
    </Box>
  );
}
