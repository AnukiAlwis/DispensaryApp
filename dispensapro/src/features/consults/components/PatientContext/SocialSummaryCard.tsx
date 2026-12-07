import { Box, Link, TextField, Typography } from "@mui/material";
import dayjs from "dayjs";
import { Patient } from "../../../patients/types";
import { patientService } from "../../../patients/services/patientService";
import { useAutosaveText } from "../../hooks/useAutosaveText";

interface SocialSummaryCardProps {
  patient: Patient;
  canEdit: boolean;
  onPatientChange: (patient: Patient) => void;
}

/**
 * Social Summary: occupation, living situation and habits, stored on the patient and autosaved.
 * It is a scratch note, so it has no edit log, only a "last updated" footer.
 */
export default function SocialSummaryCard({ patient, canEdit, onPatientChange }: SocialSummaryCardProps) {
  const { value, setValue, status, flush } = useAutosaveText({
    initial: patient.socialSummary ?? "",
    save: async (text) => {
      if (!patient.id) return;
      const updated = await patientService.updateSummaries(patient.id, { socialSummary: text });
      onPatientChange(updated);
    },
  });

  const lastUpdated =
    patient.summariesUpdatedAt && `Last updated${patient.summariesUpdatedByName ? ` by ${patient.summariesUpdatedByName}` : ""} · ${dayjs(patient.summariesUpdatedAt).format("DD MMM YYYY")}`;

  return (
    <Box data-testid="social-summary-card" sx={{ border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper", p: 2, mb: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          Social Summary
        </Typography>
        <Typography variant="caption" color={status === "error" ? "error" : "text.secondary"} role="status">
          {status === "saving" && "Saving…"}
          {status === "dirty" && "Unsaved changes…"}
          {status === "saved" && "Auto-saves"}
          {status === "error" && (
            <>
              Not saved –{" "}
              <Link component="button" type="button" onClick={() => void flush()} underline="always" color="inherit">
                retry
              </Link>
            </>
          )}
        </Typography>
      </Box>

      <TextField
        fullWidth
        multiline
        minRows={4}
        size="small"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={!canEdit}
        placeholder="Occupation, living situation, habits…"
        inputProps={{ "aria-label": "Social summary", maxLength: 8000 }}
      />

      {lastUpdated && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
          {lastUpdated}
        </Typography>
      )}
    </Box>
  );
}
