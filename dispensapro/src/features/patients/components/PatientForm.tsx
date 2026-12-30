import { TextField, Box, MenuItem, Button, Typography, Stack, Alert, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup } from "@mui/material";
import { useState } from "react";
import { AllergyStatus, Patient } from "../types";
import { allergyLines } from "../utils/allergies";

interface PatientFormProps {
  initialValues?: Partial<Patient>;
  onSubmit: (values: Omit<Patient, "id">) => void;
  onCancel?: () => void;
  submitLabel?: string;
  submitError?: string | null;
  onClearError?: () => void;
}

export default function PatientForm({
  initialValues,
  onSubmit,
  onCancel,
  submitLabel = "Save Patient",
  submitError,
  onClearError,
}: PatientFormProps) {
  const [form, setForm] = useState<Omit<Patient, "id">>({
    firstName: initialValues?.firstName || "",
    lastName: initialValues?.lastName || "",
    dob: initialValues?.dob || "",
    age: undefined,
    gender: initialValues?.gender || null,
    contact: initialValues?.contact || "",
    address: initialValues?.address || "",
    // Every patient starts as "not yet asked": an empty list must never read as "no allergies".
    allergyStatus: initialValues?.allergyStatus || "NOT_ASKED",
    allergies: initialValues?.allergies || "",
  });

  const handleChange =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm({ ...form, [field]: e.target.value });
      // Clear error when user changes name or contact fields
      if ((field === 'firstName' || field === 'lastName' || field === 'contact') && onClearError) {
        onClearError();
      }
    };

  const getMaxDate = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
  };

  const needsAllergyList = form.allergyStatus === "HAS_ALLERGIES" && allergyLines(form.allergies).length === 0;

  const isFormValid =
    form.firstName.trim() && form.lastName.trim() && form.contact.trim() && form.dob && !needsAllergyList;

  const isButtonDisabled = !isFormValid || !!submitError;

  return (
    <Box display="flex" flexDirection="column" gap={3}>
      {/* Basic Information */}
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 2, fontSize: "0.95rem" }}>
          Basic Information
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr" }}
          gap={2}
        >
          <TextField
            label="First Name"
            value={form.firstName}
            onChange={handleChange("firstName")}
            fullWidth
            required
          />
          <TextField
            label="Last Name"
            value={form.lastName}
            onChange={handleChange("lastName")}
            fullWidth
            required
          />
          <TextField
            label="Date of Birth"
            type="date"
            value={form.dob}
            onChange={handleChange("dob")}
            fullWidth
            required
            InputLabelProps={{ shrink: true }}
            inputProps={{
              max: getMaxDate()
            }}
          />
          <TextField
            label="Gender"
            select
            value={form.gender}
            onChange={handleChange("gender")}
            fullWidth
          >
            <MenuItem value="Male">Male</MenuItem>
            <MenuItem value="Female">Female</MenuItem>
            <MenuItem value="Other">Other</MenuItem>
          </TextField>
        </Box>
      </Box>

      {/* Contact Information */}
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 2, fontSize: "0.95rem" }}>
          Contact Information
        </Typography>
        <Box
          display="grid"
          gridTemplateColumns={{ xs: "1fr", md: "1fr 1fr" }}
          gap={2}
        >
          <TextField
            label="Contact Number"
            value={form.contact}
            onChange={handleChange("contact")}
            fullWidth
            required
          />
          <TextField
            label="Address"
            value={form.address}
            onChange={handleChange("address")}
            fullWidth
          />
        </Box>
      </Box>

      {/* Allergies */}
      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1, fontSize: "0.95rem" }}>
          Allergies
        </Typography>
        <FormControl>
          <FormLabel id="patient-allergy-status" sx={{ fontSize: "0.8rem" }}>
            Allergy status
          </FormLabel>
          <RadioGroup
            row
            aria-labelledby="patient-allergy-status"
            value={form.allergyStatus}
            onChange={(e) => setForm({ ...form, allergyStatus: e.target.value as AllergyStatus })}
          >
            <FormControlLabel value="NOT_ASKED" control={<Radio size="small" />} label="Not yet asked" />
            <FormControlLabel value="NONE_KNOWN" control={<Radio size="small" />} label="No known allergies" />
            <FormControlLabel value="HAS_ALLERGIES" control={<Radio size="small" />} label="Has allergies" />
          </RadioGroup>
        </FormControl>
        {form.allergyStatus === "HAS_ALLERGIES" && (
          <TextField
            label="Allergies (one per line)"
            value={form.allergies || ""}
            onChange={(e) => setForm({ ...form, allergies: e.target.value })}
            multiline
            minRows={2}
            fullWidth
            required
            error={needsAllergyList}
            helperText={needsAllergyList ? "Add at least one allergy" : "e.g. Penicillin"}
            sx={{ mt: 1.5 }}
          />
        )}
      </Box>

      {/* Error Display */}
      {submitError && (
        <Alert 
          severity="error" 
          onClose={onClearError ? onClearError : undefined}
        >
          {submitError}
        </Alert>
      )}

      {/* Footer Actions */}
      <Stack direction="row" spacing={1.5} justifyContent="flex-end" mt={1}>
        {onCancel && (
          <Button variant="outlined" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          variant="contained"
          color="primary"
          onClick={() => onSubmit({ ...form, allergies: form.allergyStatus === "HAS_ALLERGIES" ? form.allergies : "" })}
          disabled={isButtonDisabled}
        >
          {submitLabel}
        </Button>
      </Stack>
    </Box>
  );
}
