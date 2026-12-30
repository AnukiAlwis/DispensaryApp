import { useState } from "react";
import { Box, Button, Divider, IconButton, InputAdornment, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ClinicalTextField from "./ClinicalTextField";
import { TreatmentItem } from "../../types";
import { checkFee, formatLkr, isAcceptableFeeInput, treatmentCharges } from "../../utils/billing";

interface TreatmentsTabProps {
  items: TreatmentItem[];
  onChange: (items: TreatmentItem[]) => void;
  advice: string;
  onAdviceChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * Treatments: procedures given at the clinic with an OPTIONAL fee (empty or 0 = no charge), plus
 * the "Advice to patient" box. Priced treatments are billed; advice is not.
 */
export default function TreatmentsTab({ items, onChange, advice, onAdviceChange, disabled = false }: TreatmentsTabProps) {
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [fee, setFee] = useState("");

  // The add form shows why a fee cannot be added; rows only ever hold acceptable fee text.
  const feeCheck = checkFee(fee);
  const feeError = fee.trim() !== "" && !feeCheck.valid ? (feeCheck.valid ? "" : feeCheck.message) : "";
  const total = treatmentCharges(items);

  const add = () => {
    if (!name.trim() || !feeCheck.valid) return;
    onChange([...items, { name: name.trim(), notes, fee: fee.trim() }]);
    setName("");
    setNotes("");
    setFee("");
  };

  const update = (index: number, patch: Partial<TreatmentItem>) =>
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  const feeAdornment = { startAdornment: <InputAdornment position="start">LKR</InputAdornment> };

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
            label="Treatment"
            placeholder="e.g. Nebulisation"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={disabled}
            inputProps={{ maxLength: 255 }}
            helperText=" "
          />
        </Box>
        <Box sx={{ flex: "2 1 220px" }}>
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
        <Box sx={{ flex: "0 1 170px", minWidth: 140 }}>
          <ClinicalTextField
            label="Fee (optional)"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            disabled={disabled}
            InputProps={feeAdornment}
            inputProps={{ inputMode: "decimal", "aria-label": "Fee (optional)" }}
            error={feeError !== ""}
            helperText={feeError || "Leave empty for no charge"}
          />
        </Box>
        <Button
          type="submit"
          variant="contained"
          startIcon={<AddIcon />}
          disabled={disabled || !name.trim() || !feeCheck.valid}
          sx={{ mt: 0.25 }}
        >
          Add treatment
        </Button>
      </Box>

      {items.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
          No treatments added yet.
        </Typography>
      ) : (
        <Box role="table" aria-label="Treatments" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {items.map((item, index) => (
            <Box
              role="row"
              key={index}
              sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "flex-start", p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}
            >
              <Box sx={{ flex: "1 1 220px" }} role="cell">
                <ClinicalTextField
                  label="Treatment"
                  value={item.name}
                  onChange={(e) => update(index, { name: e.target.value })}
                  disabled={disabled}
                  inputProps={{ maxLength: 255 }}
                />
              </Box>
              <Box sx={{ flex: "2 1 220px" }} role="cell">
                <ClinicalTextField
                  label="Notes"
                  value={item.notes}
                  onChange={(e) => update(index, { notes: e.target.value })}
                  disabled={disabled}
                  inputProps={{ maxLength: 2000 }}
                />
              </Box>
              <Box sx={{ flex: "0 1 170px", minWidth: 140 }} role="cell">
                <ClinicalTextField
                  label="Fee"
                  value={item.fee}
                  onChange={(e) => {
                    // negative signs and a third decimal are simply not accepted
                    if (isAcceptableFeeInput(e.target.value)) update(index, { fee: e.target.value });
                  }}
                  disabled={disabled}
                  InputProps={feeAdornment}
                  inputProps={{ inputMode: "decimal", "aria-label": `Fee for ${item.name || "treatment"}` }}
                />
              </Box>
              <Tooltip title="Remove">
                <span>
                  <IconButton aria-label={`Remove ${item.name || "treatment"}`} onClick={() => remove(index)} disabled={disabled}>
                    <DeleteOutlineIcon />
                  </IconButton>
                </span>
              </Tooltip>
            </Box>
          ))}
        </Box>
      )}

      {total > 0 && (
        <Typography variant="subtitle1" sx={{ mt: 2, textAlign: "right", fontWeight: 600 }} aria-live="polite">
          Treatments total {formatLkr(total)}
        </Typography>
      )}

      <Divider sx={{ my: 3 }} />

      <ClinicalTextField
        id="advice-to-patient"
        label="Advice to patient"
        placeholder="Advice, precautions, follow-up"
        multiline
        minRows={3}
        value={advice}
        onChange={(e) => onAdviceChange(e.target.value)}
        disabled={disabled}
        inputProps={{ maxLength: 4000 }}
        helperText="Not billed. Printed with the consultation."
      />
    </Box>
  );
}
