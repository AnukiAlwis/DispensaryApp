import { Box } from "@mui/material";
import ClinicalTextField from "./ClinicalTextField";
import { DraftValues } from "../../hooks/useConsultationDraft";

type DiagnosisField = "presentingComplaint" | "examinationFindings" | "workingDiagnosis";

interface DiagnosisTabProps {
  values: Pick<DraftValues, DiagnosisField>;
  onChange: (field: DiagnosisField, value: string) => void;
  disabled?: boolean;
}

/**
 * Preliminary Diagnosis: three free-text fields, all optional, autosaved with the draft. Complaint and
 * findings suggest symptoms; the working diagnosis suggests diseases.
 */
export default function DiagnosisTab({ values, onChange, disabled = false }: DiagnosisTabProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <ClinicalTextField
        id="presenting-complaint"
        label="Presenting complaint"
        suggest="SYMPTOM"
        placeholder="What brought the patient in?"
        multiline
        minRows={2}
        value={values.presentingComplaint}
        onChange={(e) => onChange("presentingComplaint", e.target.value)}
        disabled={disabled}
        inputProps={{ maxLength: 4000 }}
      />
      <ClinicalTextField
        id="examination-findings"
        label="Examination findings"
        suggest="SYMPTOM"
        placeholder="Signs and observations"
        multiline
        minRows={2}
        value={values.examinationFindings}
        onChange={(e) => onChange("examinationFindings", e.target.value)}
        disabled={disabled}
        inputProps={{ maxLength: 4000 }}
      />
      <ClinicalTextField
        id="working-diagnosis"
        label="Working diagnosis"
        suggest="DISEASE"
        placeholder="Preliminary diagnosis"
        multiline
        minRows={2}
        value={values.workingDiagnosis}
        onChange={(e) => onChange("workingDiagnosis", e.target.value)}
        disabled={disabled}
        inputProps={{ maxLength: 4000 }}
      />
    </Box>
  );
}
