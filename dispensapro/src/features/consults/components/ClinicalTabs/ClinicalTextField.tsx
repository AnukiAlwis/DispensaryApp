import { TextField, TextFieldProps } from "@mui/material";

/**
 * The single text input used by every clinical section (diagnosis fields, test and treatment names,
 * notes, advice, outside drugs). Plain free text today.
 *
 * Keeping all clinical text inputs behind this one component is the seam for the planned word
 * auto-suggest feature: suggestions can be added here once, without touching each tab.
 */
export default function ClinicalTextField(props: TextFieldProps) {
  return <TextField fullWidth size="small" {...props} />;
}
