import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ContentPasteIcon from "@mui/icons-material/ContentPaste";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import NotesIcon from "@mui/icons-material/Notes";
import SearchIcon from "@mui/icons-material/Search";
import dayjs from "dayjs";
import { BulkAddResult, CATEGORY_LABEL, ClinicalTerm, TermCategory } from "../types";
import { clinicalTermStore, useClinicalTerms } from "../store/clinicalTermStore";
import { clinicalTermService } from "../services/clinicalTermService";
import { errorMessage } from "../utils/apiErrors";
import { AddTermDialog, DeleteTermDialog, PasteTermsDialog } from "./TermDialogs";
import { showSnackbar } from "../../../utils/showSnackbar";

const CATEGORIES: TermCategory[] = ["SYMPTOM", "DISEASE"];
const lower = (category: TermCategory) => CATEGORY_LABEL[category].toLowerCase();

const WHERE_SUGGESTED: Record<TermCategory, string> = {
  SYMPTOM: "Presenting complaint and Examination findings",
  DISEASE: "Working diagnosis and History Summary",
};

/** "Dr John Doe · 4 Nov 2026", or "Starter list" for words that came with the clinic. */
const authorLine = (t: ClinicalTerm) => {
  const name = t.updatedByName ?? t.createdByName;
  const at = t.updatedAt ?? t.createdAt;
  const date = at ? dayjs(at).format("D MMM YYYY") : "";
  if (!name) return date ? `Starter list · ${date}` : "Starter list";
  return date ? `${name} · ${date}` : name;
};

/**
 * Settings → Clinical terms: the clinic's Symptoms and Diseases lists used for suggestions while
 * typing. Doctors and admins search, add, edit, delete and paste words; changes apply to everyone.
 */
export default function ClinicalTermsSection() {
  const [category, setCategory] = useState<TermCategory>("SYMPTOM");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string; error: string | null; saving: boolean } | null>(null);
  const [deleting, setDeleting] = useState<ClinicalTerm | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addInitial, setAddInitial] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);

  const lists = { SYMPTOM: useClinicalTerms("SYMPTOM"), DISEASE: useClinicalTerms("DISEASE") };
  const current = lists[category];
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () => (q ? current.terms.filter((t) => t.term.toLowerCase().includes(q)) : current.terms),
    [current.terms, q]
  );

  const switchTab = (next: TermCategory) => {
    setCategory(next);
    setSearch("");
    setEditing(null);
  };

  const add = async (term: string): Promise<string | null> => {
    try {
      await clinicalTermStore.add(category, term);
      showSnackbar(`Added to ${CATEGORY_LABEL[category]}`, { severity: "success" });
      return null;
    } catch (error) {
      return errorMessage(error, "Could not add the word. Please try again.");
    }
  };

  const addMany = async (words: string[]): Promise<BulkAddResult | string> => {
    try {
      const result = await clinicalTermService.addMany(category, words);
      clinicalTermStore.upsertMany(category, result.added);
      return result;
    } catch (error) {
      return errorMessage(error, "Could not add the words. Please try again.");
    }
  };

  const saveEdit = async () => {
    if (!editing || editing.saving) return;
    const text = editing.text.trim();
    if (!text) {
      setEditing({ ...editing, error: "Word is required" });
      return;
    }
    setEditing({ ...editing, saving: true });
    try {
      const saved = await clinicalTermService.update(editing.id, text);
      clinicalTermStore.upsert(saved);
      setEditing(null);
    } catch (error) {
      setEditing({ ...editing, saving: false, error: errorMessage(error, "Could not save the word.") });
    }
  };

  const remove = async (term: ClinicalTerm) => {
    try {
      await clinicalTermService.remove(term.id);
      clinicalTermStore.remove(term.category, term.id);
      showSnackbar(`Deleted ‘${term.term}’`, { severity: "success" });
    } catch (error) {
      showSnackbar(errorMessage(error, "Could not delete the word."), { severity: "error" });
    }
    setDeleting(null);
  };

  const openAdd = (initial = "") => {
    setAddInitial(initial);
    setAddOpen(true);
  };

  return (
    <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 3, overflow: "hidden" }}>
      {/* Header */}
      <Box sx={{ px: 3, pt: 3, display: "flex", gap: 2, alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap" }}>
        <Box>
          <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
            Clinical terms
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Words suggested while typing consultation notes. Changes apply to everyone in the clinic.
          </Typography>
        </Box>
        <Chip
          icon={<LockOutlinedIcon sx={{ fontSize: 16 }} />}
          label="Doctors and admins only"
          variant="outlined"
          size="small"
          sx={{ color: "text.secondary", borderRadius: 4 }}
        />
      </Box>

      {/* Tabs */}
      <Tabs
        value={category}
        onChange={(_, v: TermCategory) => switchTab(v)}
        sx={{ px: 2, mt: 1, borderBottom: 1, borderColor: "divider" }}
        aria-label="Clinical term lists"
      >
        {CATEGORIES.map((c) => (
          <Tab
            key={c}
            value={c}
            sx={{ textTransform: "none", fontSize: "0.95rem", fontWeight: 500 }}
            label={
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                {CATEGORY_LABEL[c]}
                <Chip
                  size="small"
                  label={lists[c].terms.length}
                  sx={{
                    height: 20,
                    fontSize: 12,
                    fontWeight: 600,
                    bgcolor: c === category ? "#EAF1FD" : "action.hover",
                    color: c === category ? "primary.dark" : "text.secondary",
                  }}
                />
              </Box>
            }
          />
        ))}
      </Tabs>

      {/* Toolbar */}
      <Box sx={{ px: 3, py: 2, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
        <TextField
          size="small"
          placeholder={`Search ${lower(category)}…`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: "1 1 260px", maxWidth: 420 }}
          inputProps={{ "aria-label": `Search ${lower(category)}` }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Box sx={{ flexGrow: 1 }} />
        <Button variant="outlined" startIcon={<ContentPasteIcon />} onClick={() => setPasteOpen(true)}>
          Paste list
        </Button>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => openAdd()}>
          Add word
        </Button>
      </Box>

      {/* Body */}
      {current.status === "loading" && current.terms.length === 0 ? (
        <Box sx={{ py: 8, display: "flex", justifyContent: "center" }}>
          <CircularProgress size={28} aria-label="Loading" />
        </Box>
      ) : current.status === "error" && current.terms.length === 0 ? (
        <Box sx={{ px: 3, pb: 3 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void clinicalTermStore.load(category, true)}>
                Retry
              </Button>
            }
          >
            Could not load the {lower(category)} list.
          </Alert>
        </Box>
      ) : current.terms.length === 0 ? (
        <Box sx={{ py: 7, px: 3, textAlign: "center" }}>
          <Box sx={{ width: 56, height: 56, borderRadius: "50%", bgcolor: "#EAF1FD", color: "primary.main", mx: "auto", mb: 2, display: "grid", placeItems: "center" }}>
            <NotesIcon />
          </Box>
          <Typography sx={{ fontWeight: 600 }}>No {lower(category)} yet</Typography>
          <Typography color="text.secondary" sx={{ mt: 1, mb: 2.5 }}>
            Words added here are suggested in {WHERE_SUGGESTED[category]}.
          </Typography>
          <Box sx={{ display: "flex", gap: 1.5, justifyContent: "center" }}>
            <Button variant="outlined" onClick={() => setPasteOpen(true)}>
              Paste list
            </Button>
            <Button variant="contained" onClick={() => openAdd()}>
              Add word
            </Button>
          </Box>
        </Box>
      ) : shown.length === 0 ? (
        <Box sx={{ py: 7, px: 3, textAlign: "center" }}>
          <SearchIcon sx={{ fontSize: 32, color: "text.secondary" }} />
          <Typography sx={{ fontWeight: 600, mt: 1 }}>
            No {lower(category)} match ‘{search.trim()}’
          </Typography>
          <Button startIcon={<AddIcon />} sx={{ mt: 1.5, textTransform: "none", fontWeight: 600 }} onClick={() => openAdd(search.trim())}>
            Add ‘{search.trim()}’ to {CATEGORY_LABEL[category]}
          </Button>
        </Box>
      ) : (
        <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }} aria-label={CATEGORY_LABEL[category]}>
          <Box component="thead">
            <Box component="tr" sx={{ borderTop: 1, borderBottom: 1, borderColor: "divider" }}>
              <Box component="th" scope="col" sx={headCell}>
                Word
              </Box>
              <Box component="th" scope="col" sx={headCell}>
                Added by
              </Box>
              <Box component="th" scope="col" sx={{ ...headCell, width: 200 }}>
                <Box component="span" sx={visuallyHidden}>
                  Actions
                </Box>
              </Box>
            </Box>
          </Box>
          <Box component="tbody">
            {shown.map((t) => {
              const isEditing = editing?.id === t.id;
              return (
                <Box
                  component="tr"
                  key={t.id}
                  sx={{
                    borderBottom: 1,
                    borderColor: "divider",
                    bgcolor: isEditing ? "#F8FAFD" : undefined,
                    "&:hover, &:focus-within": { bgcolor: isEditing ? "#F8FAFD" : "#EAF1FD" },
                    "&:hover .row-actions, &:focus-within .row-actions": { opacity: 1 },
                  }}
                >
                  <Box component="td" sx={bodyCell}>
                    {isEditing ? (
                      <TextField
                        size="small"
                        autoFocus
                        fullWidth
                        value={editing.text}
                        onChange={(e) => setEditing({ ...editing, text: e.target.value, error: null })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void saveEdit();
                          if (e.key === "Escape") setEditing(null);
                        }}
                        error={!!editing.error}
                        helperText={
                          editing.error && (
                            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                              <ErrorOutlineIcon sx={{ fontSize: 16 }} />
                              {/already in the list/i.test(editing.error) ? "Already in the list" : editing.error}
                            </Box>
                          )
                        }
                        inputProps={{ maxLength: 255, "aria-label": `Edit ${t.term}` }}
                        sx={{ maxWidth: 420 }}
                      />
                    ) : (
                      <Typography sx={{ fontWeight: 500 }}>{t.term}</Typography>
                    )}
                  </Box>
                  <Box component="td" sx={{ ...bodyCell, color: "text.secondary" }}>
                    {authorLine(t)}
                  </Box>
                  <Box component="td" sx={{ ...bodyCell, textAlign: "right", whiteSpace: "nowrap" }}>
                    {isEditing ? (
                      <Box sx={{ display: "inline-flex", gap: 1 }}>
                        <Button variant="outlined" onClick={() => setEditing(null)}>
                          Cancel
                        </Button>
                        <Button variant="contained" onClick={() => void saveEdit()} disabled={editing.saving}>
                          Save
                        </Button>
                      </Box>
                    ) : (
                      <Box className="row-actions" sx={{ display: "inline-flex", gap: 0.5, opacity: { xs: 1, md: 0 }, transition: "opacity .15s" }}>
                        <Tooltip title="Edit">
                          <IconButton
                            aria-label={`Edit ${t.term}`}
                            color="primary"
                            onClick={() => setEditing({ id: t.id, text: t.term, error: null, saving: false })}
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton aria-label={`Delete ${t.term}`} color="error" onClick={() => setDeleting(t)}>
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    )}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      {/* Footer */}
      {current.terms.length > 0 && shown.length > 0 && (
        <Box sx={{ px: 3, py: 1.75, display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap", color: "text.secondary", fontSize: 14 }}>
          <span>
            Showing {shown.length} of {current.terms.length} · A–Z
          </span>
          <span>Edit and delete appear on row hover and on keyboard focus.</span>
        </Box>
      )}

      <AddTermDialog open={addOpen} category={category} initial={addInitial} onClose={() => setAddOpen(false)} onAdd={add} />
      <PasteTermsDialog open={pasteOpen} category={category} onClose={() => setPasteOpen(false)} onAdd={addMany} />
      <DeleteTermDialog term={deleting} onClose={() => setDeleting(null)} onDelete={remove} />
    </Box>
  );
}

const headCell = { textAlign: "left", px: 3, py: 1.5, fontSize: 13, fontWeight: 500, color: "text.secondary" } as const;
const bodyCell = { px: 3, py: 1.75, verticalAlign: "middle" } as const;
const visuallyHidden = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" } as const;
