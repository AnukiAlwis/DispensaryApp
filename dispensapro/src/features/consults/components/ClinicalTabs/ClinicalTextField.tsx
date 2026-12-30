import { TextField, TextFieldProps } from "@mui/material";
import SuggestingTextField from "./SuggestingTextField";
import { TermCategory } from "../../../settings/types";

export type ClinicalTextFieldProps = TextFieldProps & {
  /** Suggest words from the clinic's Symptoms or Diseases list while typing. Omit for plain text. */
  suggest?: TermCategory;
};

/**
 * The single text input used by every clinical section (diagnosis fields, test and treatment names,
 * notes, advice, outside drugs, History Summary). Plain free text unless `suggest` names a word list.
 */
export default function ClinicalTextField({ suggest, ...props }: ClinicalTextFieldProps) {
  if (suggest) return <SuggestingTextField category={suggest} {...props} />;
  return <TextField fullWidth size="small" {...props} />;
}
