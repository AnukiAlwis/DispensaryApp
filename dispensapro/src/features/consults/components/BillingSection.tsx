import { useState } from "react";
import { Alert, Box, Button, Chip, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import CalculateIcon from "@mui/icons-material/Calculate";
import dayjs from "dayjs";
import { Bill } from "../types";
import {
  BillBreakdown,
  DiscountPanel,
  QUICK_DISCOUNTS,
  clampPct,
  computeBreakdown,
  formatLkr,
} from "../utils/billing";

export type BillingState = "not-calculated" | "calculated" | "stale";

/** The three states, driven by the SERVER's calculatedAt / isStale so they survive reloads and other devices. */
export const getBillingState = (bill: Bill | null): BillingState => {
  if (!bill?.calculatedAt) return "not-calculated";
  return bill.isStale ? "stale" : "calculated";
};

interface BillingSectionProps {
  bill: Bill | null;
  /** Live figures, shown before the bill is calculated. */
  prescriptionItemCount: number;
  medicineCost: number;
  treatmentCharges: number;
  discounts: Record<DiscountPanel, number>;
  canEditDiscounts: boolean;
  disabled?: boolean;
  isCalculating: boolean;
  onCalculate: () => void;
  onReviewPrescription: () => void;
  onDiscountChange: (panel: DiscountPanel, value: number) => void;
}

const money = (n: number | null | undefined) => formatLkr(n ?? 0);

interface PanelProps {
  title: string;
  panel: DiscountPanel;
  amountLabel: string;
  amount: number;
  pct: number;
  netAmount: number;
  canEdit: boolean;
  disabled?: boolean;
  onChange: (panel: DiscountPanel, value: number) => void;
}

/** One panel (Doctor / Treatments / Pharmacy): a read-only amount, its discount % and its net. */
function BillingPanel({ title, panel, amountLabel, amount, pct, netAmount, canEdit, disabled, onChange }: PanelProps) {
  const [error, setError] = useState("");

  const handleInput = (raw: string) => {
    const typed = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(typed) || typed < 0 || typed > 100) {
      setError("Discount must be between 0 and 100");
    } else {
      setError("");
    }
    onChange(panel, clampPct(typed));
  };

  return (
    <Box
      data-testid={`billing-panel-${panel}`}
      sx={{ flex: "1 1 240px", minWidth: 220, p: 2, border: 1, borderColor: "divider", borderRadius: 2 }}
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>
        {title}
      </Typography>

      <TextField
        fullWidth
        size="small"
        label={amountLabel}
        value={money(amount)}
        InputProps={{ readOnly: true }}
        // read-only text: the amount can never be edited from the consultation
        inputProps={{ "aria-readonly": true }}
        sx={{ mb: 1.5 }}
      />

      <TextField
        fullWidth
        size="small"
        type="number"
        label="Discount %"
        value={pct}
        onChange={(e) => handleInput(e.target.value)}
        inputProps={{ min: 0, max: 100, "aria-label": `${title} discount percent` }}
        disabled={disabled || !canEdit}
        error={error !== ""}
        helperText={error || (canEdit ? " " : "You do not have permission to change discounts")}
      />

      <ToggleButtonGroup
        exclusive
        size="small"
        value={QUICK_DISCOUNTS.includes(pct) ? pct : null}
        onChange={(_, value: number | null) => {
          if (value !== null) {
            setError("");
            onChange(panel, value);
          }
        }}
        disabled={disabled || !canEdit}
        aria-label={`${title} quick discounts`}
        sx={{ mt: 0.5, flexWrap: "wrap" }}
      >
        {QUICK_DISCOUNTS.map((q) => (
          <ToggleButton key={q} value={q} sx={{ px: 1.25, py: 0.25 }}>
            {q}%
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      <Typography variant="body2" sx={{ mt: 1.5, fontWeight: 600 }}>
        Net {money(netAmount)}
      </Typography>
    </Box>
  );
}

/**
 * Billing & Discounts. Three states, all from the server's bill:
 *  - Not calculated: item count, medicine cost and treatment charges with the calculate action.
 *  - Calculated: Doctor / (Treatments) / Pharmacy panels and the Total Bill Amount bar.
 *  - Needs recalculation: a warning strip, the previous total struck through.
 * The doctor fee is read-only; only the discount percentages can be changed.
 */
export default function BillingSection({
  bill,
  prescriptionItemCount,
  medicineCost,
  treatmentCharges,
  discounts,
  canEditDiscounts,
  disabled = false,
  isCalculating,
  onCalculate,
  onReviewPrescription,
  onDiscountChange,
}: BillingSectionProps) {
  const state = getBillingState(bill);

  if (state === "not-calculated") {
    return (
      <Box textAlign="center" py={3}>
        <Typography variant="h6" sx={{ fontWeight: 600, mb: 0.5 }}>
          Bill not calculated yet
        </Typography>
        <Stack direction="row" spacing={3} justifyContent="center" flexWrap="wrap" sx={{ my: 2 }}>
          <Typography color="text.secondary">
            Prescription {prescriptionItemCount} {prescriptionItemCount === 1 ? "item" : "items"}
          </Typography>
          <Typography color="text.secondary">Medicine cost {money(medicineCost)}</Typography>
          {treatmentCharges > 0 && <Typography color="text.secondary">Treatments {money(treatmentCharges)}</Typography>}
        </Stack>
        <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap>
          <Button variant="outlined" onClick={onReviewPrescription} disabled={disabled} sx={{ textTransform: "none" }}>
            Review prescription
          </Button>
          <Button
            variant="contained"
            startIcon={<CalculateIcon />}
            onClick={onCalculate}
            disabled={disabled || isCalculating}
            sx={{ textTransform: "none", fontWeight: 500 }}
          >
            {isCalculating ? "Calculating..." : "Confirm Prescription & Calculate Bill"}
          </Button>
        </Stack>
      </Box>
    );
  }

  // Calculated or stale: show the bill as it was calculated (server snapshot), with live nets.
  const doctorFee = bill?.doctorFee ?? 0;
  const treatmentTotal = bill?.treatmentTotal ?? 0;
  const medicine = bill?.medicineTotal ?? 0;
  const breakdown: BillBreakdown = computeBreakdown({
    doctorFee,
    treatmentTotal,
    medicineTotal: medicine,
    doctorPct: discounts.doctor,
    treatmentPct: discounts.treatment,
    pharmacyPct: discounts.pharmacy,
  });
  const stale = state === "stale";
  const showTreatments = treatmentTotal > 0;
  const calculatedAt = bill?.calculatedAt ? dayjs(bill.calculatedAt).format("HH:mm") : "";

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 1.5 }}>
        <Chip
          size="small"
          color={stale ? "warning" : "success"}
          variant="outlined"
          label={stale ? `Calculated ${calculatedAt} (outdated)` : `Calculated ${calculatedAt}`}
        />
      </Box>

      {stale && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={onCalculate} disabled={disabled || isCalculating}>
              {isCalculating ? "Calculating..." : "Recalculate"}
            </Button>
          }
        >
          The prescription or treatments changed after this bill was calculated. Recalculate to continue.
        </Alert>
      )}

      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
        <BillingPanel
          title="Doctor"
          panel="doctor"
          amountLabel="Doctor fee"
          amount={doctorFee}
          pct={discounts.doctor}
          netAmount={breakdown.doctorNet}
          canEdit={canEditDiscounts}
          disabled={disabled}
          onChange={onDiscountChange}
        />
        {showTreatments && (
          <BillingPanel
            title="Treatments"
            panel="treatment"
            amountLabel="Treatment charges"
            amount={treatmentTotal}
            pct={discounts.treatment}
            netAmount={breakdown.treatmentNet}
            canEdit={canEditDiscounts}
            disabled={disabled}
            onChange={onDiscountChange}
          />
        )}
        <BillingPanel
          title="Pharmacy"
          panel="pharmacy"
          amountLabel="Medicine cost"
          amount={medicine}
          pct={discounts.pharmacy}
          netAmount={breakdown.pharmacyNet}
          canEdit={canEditDiscounts}
          disabled={disabled}
          onChange={onDiscountChange}
        />
      </Box>

      <Box
        data-testid="billing-total"
        sx={{
          mt: 2,
          p: 2,
          borderRadius: 2,
          bgcolor: "action.hover",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1,
        }}
      >
        <Box>
          <Typography variant="body2" color="text.secondary">
            Total Bill Amount
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            Doctor {money(breakdown.doctorNet)}
            {showTreatments && ` · Treatments ${money(breakdown.treatmentNet)}`}
            {` · Pharmacy ${money(breakdown.pharmacyNet)}`}
          </Typography>
          {breakdown.saved > 0 && (
            <Typography variant="caption" color="success.main" component="div">
              You save {money(breakdown.saved)}
            </Typography>
          )}
        </Box>
        <Typography
          variant="h5"
          sx={{ fontWeight: 700, textDecoration: stale ? "line-through" : "none", color: stale ? "text.disabled" : "text.primary" }}
          aria-label={stale ? "Previous total, outdated" : "Total bill amount"}
        >
          {money(breakdown.total)}
        </Typography>
      </Box>
    </Box>
  );
}
