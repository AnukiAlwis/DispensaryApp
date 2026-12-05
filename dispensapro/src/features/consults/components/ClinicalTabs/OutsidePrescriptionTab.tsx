import { useState } from "react";
import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ClinicalTextField from "./ClinicalTextField";
import { OutsidePrescriptionItem } from "../../types";

interface OutsidePrescriptionTabProps {
  items: OutsidePrescriptionItem[];
  onChange: (items: OutsidePrescriptionItem[]) => void;
  disabled?: boolean;
}

const EMPTY: OutsidePrescriptionItem = { drug: "", dose: "", frequency: "", days: "", notes: "" };

/** Digits only, up to 4 characters (the server allows up to 3650 days). */
const onlyDays = (value: string) => (/^\d{0,4}$/.test(value) ? value : null);

/**
 * Outside Prescription: drugs the patient buys elsewhere, entered as free text (no stock lookup).
 * They are never billed, never touch stock, and print on their own page.
 */
export default function OutsidePrescriptionTab({ items, onChange, disabled = false }: OutsidePrescriptionTabProps) {
  const [draft, setDraft] = useState<OutsidePrescriptionItem>(EMPTY);

  const add = () => {
    if (!draft.drug.trim()) return;
    onChange([...items, { ...draft, drug: draft.drug.trim() }]);
    setDraft(EMPTY);
  };

  const update = (index: number, patch: Partial<OutsidePrescriptionItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Drugs the patient will buy elsewhere. These are not billed and do not use pharmacy stock.
      </Typography>

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", mb: 2 }}
      >
        <Box sx={{ flex: "2 1 200px" }}>
          <ClinicalTextField
            label="Drug"
            placeholder="e.g. Cetirizine 10 mg"
            value={draft.drug}
            onChange={(e) => setDraft({ ...draft, drug: e.target.value })}
            disabled={disabled}
            inputProps={{ maxLength: 255 }}
          />
        </Box>
        <Box sx={{ flex: "1 1 120px" }}>
          <ClinicalTextField
            label="Dose"
            placeholder="e.g. 1 tab"
            value={draft.dose}
            onChange={(e) => setDraft({ ...draft, dose: e.target.value })}
            disabled={disabled}
            inputProps={{ maxLength: 255 }}
          />
        </Box>
        <Box sx={{ flex: "1 1 130px" }}>
          <ClinicalTextField
            label="Frequency"
            placeholder="e.g. Nocte"
            value={draft.frequency}
            onChange={(e) => setDraft({ ...draft, frequency: e.target.value })}
            disabled={disabled}
            inputProps={{ maxLength: 255 }}
          />
        </Box>
        <Box sx={{ flex: "0 1 90px", minWidth: 80 }}>
          <ClinicalTextField
            label="Days"
            value={draft.days}
            onChange={(e) => {
              const next = onlyDays(e.target.value);
              if (next !== null) setDraft({ ...draft, days: next });
            }}
            disabled={disabled}
            inputProps={{ inputMode: "numeric" }}
          />
        </Box>
        <Box sx={{ flex: "2 1 200px" }}>
          <ClinicalTextField
            label="Notes"
            placeholder="Optional"
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            disabled={disabled}
            inputProps={{ maxLength: 2000 }}
          />
        </Box>
        <Button type="submit" variant="contained" startIcon={<AddIcon />} disabled={disabled || !draft.drug.trim()}>
          Add drug
        </Button>
      </Box>

      {items.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 3, textAlign: "center" }}>
          No outside prescription items yet.
        </Typography>
      ) : (
        <Box role="table" aria-label="Outside prescription" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {items.map((item, index) => (
            <Box
              role="row"
              key={index}
              sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}
            >
              <Box sx={{ flex: "2 1 200px" }} role="cell">
                <ClinicalTextField label="Drug" value={item.drug} onChange={(e) => update(index, { drug: e.target.value })} disabled={disabled} inputProps={{ maxLength: 255 }} />
              </Box>
              <Box sx={{ flex: "1 1 120px" }} role="cell">
                <ClinicalTextField label="Dose" value={item.dose} onChange={(e) => update(index, { dose: e.target.value })} disabled={disabled} inputProps={{ maxLength: 255 }} />
              </Box>
              <Box sx={{ flex: "1 1 130px" }} role="cell">
                <ClinicalTextField label="Frequency" value={item.frequency} onChange={(e) => update(index, { frequency: e.target.value })} disabled={disabled} inputProps={{ maxLength: 255 }} />
              </Box>
              <Box sx={{ flex: "0 1 90px", minWidth: 80 }} role="cell">
                <ClinicalTextField
                  label="Days"
                  value={item.days}
                  onChange={(e) => {
                    const next = onlyDays(e.target.value);
                    if (next !== null) update(index, { days: next });
                  }}
                  disabled={disabled}
                  inputProps={{ inputMode: "numeric" }}
                />
              </Box>
              <Box sx={{ flex: "2 1 200px" }} role="cell">
                <ClinicalTextField label="Notes" value={item.notes} onChange={(e) => update(index, { notes: e.target.value })} disabled={disabled} inputProps={{ maxLength: 2000 }} />
              </Box>
              <Tooltip title="Remove">
                <span>
                  <IconButton aria-label={`Remove ${item.drug || "drug"}`} onClick={() => remove(index)} disabled={disabled}>
                    <DeleteOutlineIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
