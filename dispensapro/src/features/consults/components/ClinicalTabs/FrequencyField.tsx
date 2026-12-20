import { Autocomplete, Box, TextField } from "@mui/material";
import { FREQUENCY_TERMS, filterFrequencyTerms, findFrequencyTerm } from "../../utils/frequencyTerms";

interface FrequencyFieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  label?: string;
  /** true (default): the list is a suggestion and any text is accepted. false: only a listed code can be picked. */
  allowFreeText?: boolean;
  size?: "small" | "medium";
}

const CODES = FREQUENCY_TERMS.map((t) => t.code);

/**
 * Frequency input: a dropdown of standard abbreviations (OD, BD, TDS, Nocte, ...) each shown with
 * its meaning. The short code is what gets stored.
 */
export default function FrequencyField({
  value,
  onChange,
  disabled = false,
  label = "Frequency",
  allowFreeText = true,
  size = "small",
}: FrequencyFieldProps) {
  const term = findFrequencyTerm(value);

  // Only report real changes: Autocomplete also fires on mount/reset, which must not mark the draft dirty.
  const report = (next: string) => {
    if (next !== value) onChange(next);
  };

  return (
    <Autocomplete<string, false, false, boolean>
      freeSolo={allowFreeText}
      size={size}
      options={CODES}
      value={allowFreeText ? value : term?.code ?? null}
      // Free text: the typed text is the value. Pick-only: the input is just a search box.
      {...(allowFreeText ? { inputValue: value, onInputChange: (_: unknown, next: string) => report(next) } : {})}
      onChange={(_, next) => report(next ?? "")}
      filterOptions={(_, state) => filterFrequencyTerms(state.inputValue).map((t) => t.code)}
      disabled={disabled}
      // The list is wider than the narrow input so "TDS  Three times daily" fits on one line.
      // MUI sets the popper's width inline to match the input, hence !important.
      slotProps={{
        popper: {
          placement: "bottom-start",
          sx: { width: "max-content !important", minWidth: 280 },
        },
      }}
      renderOption={(props, code) => {
        const { key, ...rest } = props as typeof props & { key: string };
        return (
          <Box component="li" key={key} {...rest} sx={{ gap: 1.5, whiteSpace: "nowrap" }}>
            <Box component="span" sx={{ fontWeight: 600, minWidth: 52 }}>
              {code}
            </Box>
            <Box component="span" sx={{ color: "text.secondary" }}>
              {findFrequencyTerm(code)?.meaning}
            </Box>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          fullWidth
          label={label}
          placeholder="e.g. TDS"
          inputProps={{ ...params.inputProps, maxLength: 255 }}
        />
      )}
    />
  );
}
