import { useState } from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ClinicalTextField from "./ClinicalTextField";
import { InvestigationItem } from "../../types";

interface InvestigationsTabProps {
  items: InvestigationItem[];
  onChange: (items: InvestigationItem[]) => void;
  disabled?: boolean;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Investigations: a table of tests, each with notes. Tests are typed in (no quick picks).
 * A duplicate name is flagged inline but still allowed.
 */
export default function InvestigationsTab({ items, onChange, disabled = false }: InvestigationsTabProps) {
  const [test, setTest] = useState("");
  const [notes, setNotes] = useState("");

  const isDuplicate = test.trim() !== "" && items.some((i) => sameName(i.test, test));

  const add = () => {
    if (!test.trim()) return;
    onChange([...items, { test: test.trim(), notes }]);
    setTest("");
    setNotes("");
  };

  const update = (index: number, patch: Partial<InvestigationItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <Box>
      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", mb: 2 }}
      >
        <Box sx={{ flex: "1 1 220px" }}>
          <ClinicalTextField
            label="Test"
            placeholder="e.g. FBC, Throat swab"
            value={test}
            onChange={(e) => setTest(e.target.value)}
            disabled={disabled}
            inputProps={{ maxLength: 255 }}
            error={isDuplicate}
            helperText={isDuplicate ? "Already in the list. You can still add it." : " "}
          />
        </Box>
        <Box sx={{ flex: "2 1 260px" }}>
          <ClinicalTextField
            label="Notes"
            placeholder="Optional"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={disabled}
            inputProps={{ maxLength: 2000 }}
            helperText=" "
          />
        </Box>
        <Button type="submit" variant="contained" startIcon={<AddIcon />} disabled={disabled || !test.trim()} sx={{ mt: 0.25 }}>
          Add test
        </Button>
      </Box>

      {items.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          No investigations added yet.
        </Typography>
      ) : (
        <Box role="table" aria-label="Investigations" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {items.map((item, index) => {
            const duplicate = items.some((other, j) => j !== index && sameName(other.test, item.test));
            return (
              <Box
                role="row"
                key={index}
                sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}
              >
                <Box sx={{ flex: "1 1 220px" }} role="cell">
                  <ClinicalTextField
                    label="Test"
                    value={item.test}
                    onChange={(e) => update(index, { test: e.target.value })}
                    disabled={disabled}
                    inputProps={{ maxLength: 255 }}
                    error={duplicate}
                    helperText={duplicate ? "Duplicate test name" : undefined}
                  />
                </Box>
                <Box sx={{ flex: "2 1 260px" }} role="cell">
                  <ClinicalTextField
                    label="Notes"
                    value={item.notes}
                    onChange={(e) => update(index, { notes: e.target.value })}
                    disabled={disabled}
                    inputProps={{ maxLength: 2000 }}
                  />
                </Box>
                <Tooltip title="Remove">
                  <span>
                    <IconButton aria-label={`Remove ${item.test || "test"}`} onClick={() => remove(index)} disabled={disabled}>
                      <DeleteOutlineIcon />
                    </IconButton>
                  </span>
                </Tooltip>
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
