import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  IconButton,
  Popover,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { AllergyStatus, Patient } from "../../../patients/types";
import { patientService } from "../../../patients/services/patientService";
import { allergyLines, apiErrorMessage, statusOf } from "../../../patients/utils/allergies";

interface AllergyCellProps {
  patient: Patient;
  /** May the user record or change allergies (consult-edit or patient-edit)? */
  canEdit: boolean;
  onPatientChange: (patient: Patient) => void;
}

/**
 * The patient's allergies in three clearly different states:
 *  - Not yet asked: an amber chip with a "Record" action (never mistaken for "none")
 *  - No known allergies: a neutral green chip with a check
 *  - Has allergies: one warning badge per allergy
 */
export default function AllergyCell({ patient, canEdit, onPatientChange }: AllergyCellProps) {
  const status = statusOf(patient);
  const list = allergyLines(patient.allergies);

  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draftStatus, setDraftStatus] = useState<AllergyStatus>(status);
  const [draftList, setDraftList] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const open = (el: HTMLElement) => {
    setDraftStatus(status);
    setDraftList(list.join("\n"));
    setError("");
    setAnchor(el);
  };

  const needsList = draftStatus === "HAS_ALLERGIES" && allergyLines(draftList).length === 0;

  const save = async () => {
    if (!patient.id || needsList) return;
    setSaving(true);
    setError("");
    try {
      const updated = await patientService.updateSummaries(patient.id, {
        allergyStatus: draftStatus,
        ...(draftStatus === "HAS_ALLERGIES" ? { allergies: draftList } : {}),
      });
      onPatientChange(updated);
      setAnchor(null);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not save the allergies. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box data-testid="allergy-cell" data-status={status}>
      <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center">
        {status === "HAS_ALLERGIES" &&
          list.map((allergy) => (
            <Chip
              key={allergy}
              data-testid="allergy-badge"
              color="warning"
              size="small"
              icon={<WarningAmberIcon />}
              label={allergy}
              sx={{ fontWeight: 600 }}
            />
          ))}

        {status === "NONE_KNOWN" && (
          <Chip
            size="small"
            color="success"
            variant="outlined"
            icon={<CheckCircleOutlineIcon />}
            label="No known allergies"
          />
        )}

        {status === "NOT_ASKED" && (
          <>
            <Chip size="small" variant="outlined" color="warning" label="Not yet asked" />
            {canEdit && (
              <Button size="small" onClick={(e) => open(e.currentTarget)} sx={{ textTransform: "none", minWidth: 0, py: 0 }}>
                Record
              </Button>
            )}
          </>
        )}

        {status !== "NOT_ASKED" && canEdit && (
          <Tooltip title="Edit allergies">
            <IconButton size="small" aria-label="Edit allergies" onClick={(e) => open(e.currentTarget)}>
              <EditOutlinedIcon fontSize="inherit" />
            </IconButton>
          </Tooltip>
        )}
      </Stack>

      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => !saving && setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      >
        <Box sx={{ p: 2, width: 320 }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
            Allergies
          </Typography>
          <RadioGroup
            aria-label="Allergy status"
            value={draftStatus}
            onChange={(e) => setDraftStatus(e.target.value as AllergyStatus)}
          >
            <FormControlLabel value="NOT_ASKED" control={<Radio size="small" />} label="Not yet asked" />
            <FormControlLabel value="NONE_KNOWN" control={<Radio size="small" />} label="No known allergies" />
            <FormControlLabel value="HAS_ALLERGIES" control={<Radio size="small" />} label="Has allergies" />
          </RadioGroup>

          {draftStatus === "HAS_ALLERGIES" && (
            <TextField
              label="Allergies (one per line)"
              value={draftList}
              onChange={(e) => setDraftList(e.target.value)}
              multiline
              minRows={3}
              fullWidth
              size="small"
              autoFocus
              error={needsList}
              helperText={needsList ? "Add at least one allergy" : " "}
              sx={{ mt: 1 }}
            />
          )}

          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}

          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1.5 }}>
            <Button size="small" onClick={() => setAnchor(null)} disabled={saving}>
              Cancel
            </Button>
            <Button size="small" variant="contained" onClick={() => void save()} disabled={saving || needsList}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </Stack>
        </Box>
      </Popover>
    </Box>
  );
}
