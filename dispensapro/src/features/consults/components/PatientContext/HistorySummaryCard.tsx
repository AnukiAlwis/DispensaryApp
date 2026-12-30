import { useState } from "react";
import { Alert, Box, Button, List, ListItem, ListItemText, Stack, Typography } from "@mui/material";
import ClinicalTextField from "../ClinicalTabs/ClinicalTextField";
import dayjs from "dayjs";
import { Patient } from "../../../patients/types";
import { patientService } from "../../../patients/services/patientService";
import { apiErrorMessage } from "../../../patients/utils/allergies";
import HistoryEditsDialog from "./HistoryEditsDialog";

interface HistorySummaryCardProps {
  patient: Patient;
  /** Any user with consult-edit or patient-edit in the tenant may edit, not only the treating doctor. */
  canEdit: boolean;
  onPatientChange: (patient: Patient) => void;
}

/** Same notion of "unchanged" as the server: line endings and trailing whitespace do not count. */
const normalise = (text: string | null | undefined) => (text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trimEnd();

const lines = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

/**
 * History Summary: the patient's long-term medical history as a list. Edit switches to a textarea;
 * Save is explicit and every real change is logged (who, when, what). If someone else saved first,
 * a conflict banner appears and the doctor's text is kept: nothing is lost silently.
 */
export default function HistorySummaryCard({ patient, canEdit, onPatientChange }: HistorySummaryCardProps) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<Patient | null>(null);
  const [showLatest, setShowLatest] = useState(false);
  const [editsOpen, setEditsOpen] = useState(false);

  const items = lines(patient.historySummary);
  const editCount = patient.historyEditCount ?? 0;

  const startEdit = () => {
    setText(patient.historySummary ?? "");
    setError("");
    setConflict(null);
    setShowLatest(false);
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
    setConflict(null);
    setError("");
  };

  const save = async (versionOverride?: number) => {
    if (!patient.id) return;

    // nothing changed: leave edit mode without calling the server (it would not log anything anyway)
    if (versionOverride === undefined && normalise(text) === normalise(patient.historySummary)) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const updated = await patientService.updateSummaries(patient.id, {
        historySummary: text,
        historySummaryVersion: versionOverride ?? patient.historySummaryVersion ?? 0,
      });
      onPatientChange(updated);
      setEditing(false);
      setConflict(null);
    } catch (err: any) {
      if (err?.response?.status === 409 && err.response.data) {
        setConflict(err.response.data as Patient); // keep the doctor's text in the box
      } else {
        setError(apiErrorMessage(err, "Could not save the history summary. Try again."));
      }
    } finally {
      setSaving(false);
    }
  };

  const editor = conflict?.historyEditedByName || "Someone else";
  const editedAt = conflict?.historyEditedAt ? ` at ${dayjs(conflict.historyEditedAt).format("hh:mm A")}` : "";

  return (
    <Box data-testid="history-summary-card" sx={{ border: 1, borderColor: "divider", borderRadius: 2, bgcolor: "background.paper", p: 2, mb: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1, flexWrap: "wrap" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          History Summary
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button size="small" onClick={() => setEditsOpen(true)} disabled={editCount === 0} sx={{ textTransform: "none" }}>
            Edit history ({editCount})
          </Button>
          {canEdit && !editing && (
            <Button size="small" variant="outlined" onClick={startEdit} sx={{ textTransform: "none" }}>
              Edit
            </Button>
          )}
        </Stack>
      </Box>

      {!editing && (
        <>
          {items.length === 0 ? (
            <Typography color="text.secondary" variant="body2">
              No history recorded
            </Typography>
          ) : (
            <List dense disablePadding sx={{ listStyleType: "disc", pl: 2.5 }} aria-label="Medical history">
              {items.map((item, i) => (
                <ListItem key={i} disableGutters sx={{ display: "list-item", py: 0 }}>
                  <ListItemText primary={item} />
                </ListItem>
              ))}
            </List>
          )}
          {patient.historyEditedAt && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
              Last edited{patient.historyEditedByName ? ` by ${patient.historyEditedByName}` : ""} · {dayjs(patient.historyEditedAt).format("DD MMM YYYY")}
            </Typography>
          )}
        </>
      )}

      {editing && (
        <Box>
          {conflict && (
            <Alert
              severity="warning"
              sx={{ mb: 1.5, "& .MuiAlert-message": { width: "100%" } }}
            >
              {editor} updated this{editedAt} while you were editing. Your text is still here.
              <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                <Button color="inherit" size="small" onClick={() => setShowLatest((v) => !v)}>
                  {showLatest ? "Hide latest" : "Show latest"}
                </Button>
                <Button color="inherit" size="small" disabled={saving} onClick={() => void save(conflict.historySummaryVersion ?? 0)}>
                  Overwrite
                </Button>
              </Stack>
            </Alert>
          )}

          {conflict && showLatest && (
            <Box data-testid="latest-history" sx={{ mb: 1.5, p: 1, bgcolor: "action.hover", borderRadius: 1, whiteSpace: "pre-wrap", fontSize: "0.875rem" }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                Latest saved version
              </Typography>
              {conflict.historySummary || "(empty)"}
            </Box>
          )}

          <ClinicalTextField
            suggest="DISEASE"
            multiline
            minRows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="One item per line, e.g. Diabetes mellitus (Type 2) since 2010"
            inputProps={{ "aria-label": "History summary", maxLength: 20000 }}
            autoFocus
          />

          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}

          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ mt: 1.5 }}>
            <Button size="small" onClick={cancel} disabled={saving}>
              Cancel
            </Button>
            <Button size="small" variant="contained" onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </Stack>
        </Box>
      )}

      {patient.id && <HistoryEditsDialog open={editsOpen} onClose={() => setEditsOpen(false)} patientId={patient.id} />}
    </Box>
  );
}
