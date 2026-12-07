import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import dayjs from "dayjs";
import { HistoryEdit } from "../../../patients/types";
import { patientService } from "../../../patients/services/patientService";
import { apiErrorMessage } from "../../../patients/utils/allergies";
import { lineDiff } from "../../../../utils/lineDiff";

interface HistoryEditsDialogProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
}

const PAGE_SIZE = 20;

const initials = (name: string | null) =>
  (name ?? "?")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";

/** What changed in one edit: unchanged lines muted, added lines green, removed lines red. */
function DiffView({ before, after }: { before: string | null; after: string | null }) {
  const { ops } = lineDiff(before, after);
  return (
    <Box
      data-testid="history-diff"
      sx={{ mt: 1, border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden", fontFamily: "monospace", fontSize: "0.85rem" }}
    >
      {ops.length === 0 && (
        <Box sx={{ p: 1, color: "text.secondary" }}>Empty</Box>
      )}
      {ops.map((op, i) => (
        <Box
          key={i}
          data-diff={op.type}
          data-testid="diff-line"
          sx={{
            px: 1,
            py: 0.25,
            whiteSpace: "pre-wrap",
            color: op.type === "same" ? "text.secondary" : op.type === "add" ? "success.dark" : "error.dark",
            bgcolor: op.type === "add" ? "rgba(46, 125, 50, 0.12)" : op.type === "remove" ? "rgba(211, 47, 47, 0.12)" : "transparent",
            textDecoration: op.type === "remove" ? "line-through" : "none",
          }}
        >
          <Box component="span" aria-hidden sx={{ display: "inline-block", width: 16 }}>
            {op.type === "add" ? "+" : op.type === "remove" ? "−" : " "}
          </Box>
          {op.type === "add" ? <Box component="span" sx={visuallyHidden}>Added: </Box> : op.type === "remove" ? <Box component="span" sx={visuallyHidden}>Removed: </Box> : null}
          {op.text || " "}
        </Box>
      ))}
    </Box>
  );
}

/**
 * The History Summary edit history as a vertical timeline, newest first: who edited, when, a
 * "+n / −m lines" summary, and an expandable line-by-line view of what changed.
 */
export default function HistoryEditsDialog({ open, onClose, patientId }: HistoryEditsDialogProps) {
  const [items, setItems] = useState<HistoryEdit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError("");
      try {
        const result = await patientService.getHistoryEdits(patientId, nextPage, PAGE_SIZE);
        setItems((prev) => (nextPage === 0 ? result.items : [...prev, ...result.items]));
        setTotal(result.total);
        setPage(nextPage);
      } catch (err) {
        setError(apiErrorMessage(err, "Could not load the edit history."));
      } finally {
        setLoading(false);
      }
    },
    [patientId]
  );

  useEffect(() => {
    if (open) {
      setItems([]);
      setExpanded(new Set());
      void load(0);
    }
  }, [open, load]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="history-edits-title">
      <DialogTitle id="history-edits-title">History Summary edit history</DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {!loading && !error && items.length === 0 && (
          <Typography color="text.secondary">No edits recorded yet.</Typography>
        )}

        <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0, position: "relative" }} aria-label="Edit timeline">
          {items.map((edit, index) => {
            const diff = lineDiff(edit.previousValue, edit.newValue);
            const created = !edit.previousValue || edit.previousValue.trim() === "";
            const isOpen = expanded.has(edit.id);
            const last = index === items.length - 1;
            return (
              <Box
                component="li"
                key={edit.id}
                data-testid="history-edit-entry"
                sx={{ position: "relative", pl: 5, pb: last ? 0 : 3 }}
              >
                {/* the vertical line and the avatar dot */}
                {!last && <Box aria-hidden sx={{ position: "absolute", left: 17, top: 36, bottom: 0, width: 2, bgcolor: "divider" }} />}
                <Avatar sx={{ position: "absolute", left: 0, top: 0, width: 36, height: 36, fontSize: "0.85rem", bgcolor: "primary.main" }}>
                  {initials(edit.editedByName)}
                </Avatar>

                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                  <Typography variant="subtitle2">{edit.editedByName ?? "Unknown user"}</Typography>
                  {created && <Chip size="small" label="Created" color="primary" variant="outlined" />}
                  <Chip size="small" variant="outlined" label={`+${diff.added} / −${diff.removed} lines`} />
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {dayjs(edit.editedAt).format("DD MMM YYYY, hh:mm A")}
                </Typography>

                <Box>
                  <Button
                    size="small"
                    onClick={() => toggle(edit.id)}
                    aria-expanded={isOpen}
                    sx={{ textTransform: "none", px: 0 }}
                  >
                    {isOpen ? "Hide changes" : "Show changes"}
                  </Button>
                </Box>
                {isOpen && <DiffView before={edit.previousValue} after={edit.newValue} />}
              </Box>
            );
          })}
        </Box>

        {loading && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
            <CircularProgress size={24} aria-label="Loading" />
          </Box>
        )}

        {!loading && items.length < total && (
          <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
            <Button onClick={() => void load(page + 1)}>Load more</Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
