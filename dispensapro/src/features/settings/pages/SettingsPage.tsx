import { Box, List, ListItemButton, ListItemIcon, ListItemText, Typography } from "@mui/material";
import NotesIcon from "@mui/icons-material/Notes";
import PageHeader from "../../../components/PageHeader";
import ClinicalTermsSection from "../components/ClinicalTermsSection";

/**
 * Settings: clinic-wide configuration. One section for now (Clinical terms); the left navigation
 * leaves room for more sections later.
 */
export default function SettingsPage() {
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <PageHeader title="Settings" />
      <Box sx={{ display: "flex", gap: 3, alignItems: "flex-start", flexDirection: { xs: "column", md: "row" }, mt: 2 }}>
        <Box
          component="nav"
          aria-label="Settings sections"
          sx={{ width: { xs: "100%", md: 260 }, flexShrink: 0, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, p: 1 }}
        >
          <Typography sx={{ px: 1.5, pt: 1, pb: 0.5, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "text.secondary" }}>
            Consultation
          </Typography>
          <List disablePadding>
            <ListItemButton selected aria-current="page" sx={{ borderRadius: 2, "&.Mui-selected": { bgcolor: "#EAF1FD", color: "primary.dark" } }}>
              <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
                <NotesIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Clinical terms" primaryTypographyProps={{ fontWeight: 600 }} />
            </ListItemButton>
          </List>
        </Box>
        <Box sx={{ flex: 1, minWidth: 0, width: "100%" }}>
          <ClinicalTermsSection />
        </Box>
      </Box>
    </Box>
  );
}
