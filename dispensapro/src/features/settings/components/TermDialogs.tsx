import { useEffect, useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { BulkAddResult, CATEGORY_LABEL, ClinicalTerm, TermCategory } from "../types";

const singular = (category: TermCategory) => (category === "SYMPTOM" ? "symptoms" : "diseases");

const dialogPaper = { sx: { borderRadius: 3, p: 1 } };

/** "Add to Symptoms": one word. */
export function AddTermDialog({
  open,
  category,
  initial = "",
  onClose,
  onAdd,
}: {
  open: boolean;
  category: TermCategory;
  initial?: string;
  onClose: () => void;
  /** Resolves to an error message to show, or null when added. */
  onAdd: (term: string) => Promise<string | null>;
}) {
  const [term, setTerm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTerm(initial);
      setError(null);
    }
  }, [open, initial]);

  const submit = async () => {
    if (!term.trim() || saving) return;
    setSaving(true);
    const message = await onAdd(term.trim());
    setSaving(false);
    if (message) setError(message);
    else onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" PaperProps={dialogPaper}>
      <DialogTitle sx={{ fontWeight: 600 }}>Add to {CATEGORY_LABEL[category]}</DialogTitle>
      <DialogContent>
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          sx={{ pt: 1 }}
        >
          <TextField
            autoFocus
            fullWidth
            label="Word"
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setError(null);
            }}
            error={!!error}
            helperText={error ?? "Write it as you want it suggested."}
            inputProps={{ maxLength: 255 }}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!term.trim() || saving}>
          {saving ? "Adding…" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** "Paste a list of symptoms": words separated by commas or new lines, then a result summary. */
/** Splits pasted text on commas and new lines; trims and drops empty entries. */
export const splitTermList = (text: string): string[] =>
  text
    .split(/[,\r\n]+/)
    .map((w) => w.trim())
    .filter(Boolean);

export function PasteTermsDialog({
  open,
  category,
  onClose,
  onAdd,
}: {
  open: boolean;
  category: TermCategory;
  onClose: () => void;
  /** Resolves to the result, or an error message. */
  onAdd: (words: string[]) => Promise<BulkAddResult | string>;
}) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<BulkAddResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setText("");
      setResult(null);
      setError(null);
    }
  }, [open]);

  const words = splitTermList(text);
  const wordCount = words.length;

  const submit = async () => {
    if (!wordCount || saving) return;
    setSaving(true);
    const outcome = await onAdd(words);
    setSaving(false);
    if (typeof outcome === "string") setError(outcome);
    else setResult(outcome);
  };

  const title = `Paste a list of ${singular(category)}`;

  if (result) {
    const shown = result.skipped.slice(0, 5).join(", ");
    return (
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" PaperProps={dialogPaper}>
        <DialogTitle sx={{ fontWeight: 600 }}>{title}</DialogTitle>
        <DialogContent>
          <Alert icon={<CheckCircleOutlineIcon />} severity="success" sx={{ borderRadius: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>
              {result.added.length} added · {result.skippedCount} skipped
            </Typography>
            {result.skippedCount > 0 && (
              <Typography variant="body2">
                Already in the list{shown ? `: ${shown}${result.skipped.length > 5 ? "…" : ""}` : ""}
              </Typography>
            )}
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="contained" onClick={onClose}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" PaperProps={dialogPaper}>
      <DialogTitle sx={{ fontWeight: 600 }}>{title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }} component="label" htmlFor="paste-terms">
          Separate words with commas or new lines
        </Typography>
        <TextField
          id="paste-terms"
          autoFocus
          fullWidth
          multiline
          minRows={8}
          maxRows={14}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          placeholder="Fever, Cough, Night sweats"
          inputProps={{ "aria-label": "Separate words with commas or new lines" }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {wordCount === 1 ? "1 word" : `${wordCount} words`}
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!wordCount || saving}>
          {saving ? "Adding…" : "Add"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** "Delete 'Night sweats'?" */
export function DeleteTermDialog({
  term,
  onClose,
  onDelete,
}: {
  term: ClinicalTerm | null;
  onClose: () => void;
  onDelete: (term: ClinicalTerm) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={!!term} onClose={onClose} fullWidth maxWidth="xs" PaperProps={dialogPaper}>
      <DialogTitle sx={{ fontWeight: 600 }}>Delete ‘{term?.term}’?</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary">It will no longer be suggested. Notes already written are not changed.</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="outlined" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          disabled={busy}
          onClick={async () => {
            if (!term) return;
            setBusy(true);
            await onDelete(term);
            setBusy(false);
          }}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
}
