## Why

Doctors type the same clinical words many times a day: symptoms such as "Headache" or "Fainting" in the presenting complaint, and diseases such as "Type 2 diabetes mellitus" in the working diagnosis and the patient's history. Typing them in full is slow and leads to inconsistent spelling across visits and doctors. The doctor has asked for a suggestion list: type one or two letters, pick the right word, and carry on writing.

The clinical text boxes were already built on one shared component (`ClinicalTextField`) so that suggestions could be added in one place later (see `consultation-clinical-tabs`). This change adds them.

## What Changes

- **Suggestions while typing** in four boxes:

  | Box | Where | Suggests |
  |---|---|---|
  | Presenting complaint | Consultation, Preliminary Diagnosis tab | Symptoms |
  | Examination findings | Consultation, Preliminary Diagnosis tab | Symptoms |
  | Working diagnosis | Consultation, Preliminary Diagnosis tab | Diseases |
  | History Summary | Patient context panel (right column) | Diseases |

  After one letter, a short list of matching words appears for the entry being typed (the text after the last comma, semicolon or line break). Picking one fills in that entry and the doctor keeps typing in the same box. Several entries fit in one box ("Headache, Fainting, Vomiting"). Free text is always allowed: a suggestion is a shortcut, never a restriction. The list works fully from the keyboard.
- **Quick add from the box**: when the typed entry is not in the list, the suggestion list offers "Add '…' to Symptoms" (or Diseases), so a doctor can grow the list without leaving the consultation.
- **Per-clinic word lists**: each tenant has its own Symptoms list and Diseases list. A word added by one doctor is suggested to every doctor in that clinic and never to other clinics.
- **Starter list**: each clinic's lists start from a starter list approved by the doctor. It is loaded once per clinic; words a clinic later deletes are not brought back.
- **New Settings page** (new side-menu item) with a **Clinical terms** section where doctors and admins can view, search, add, edit and delete words in both lists, and add many words at once by pasting them separated by commas or new lines.
- **New permission** `CLINICAL_TERMS_MANAGE` for the Settings page and quick add, granted to the doctor and admin roles.

## Non-goals

- Suggestions for Investigations (test names), Treatments, Advice to patient, Social Summary, notes or any other box. These stay plain text; the same mechanism can be extended to them later with their own lists.
- Ranking by how often a word is used, or learning words automatically from what doctors type.
- Coded terminologies (ICD-10, SNOMED CT) or linking a word to a code.
- Changing text already saved in consultations or patient records when a word is edited or deleted in the list.
- Sharing a list between clinics.

## Capabilities

### New Capabilities
- `clinical-term-suggestions`: Suggestion list while typing in the four clinical boxes, keyboard use, and quick add of a missing word.
- `clinical-term-library`: Per-tenant Symptoms and Diseases lists, the starter list, the Settings page for managing them, and who may manage them.

### Modified Capabilities
<!-- openspec/specs/ has no spec files yet. -->

## Impact

- **Backend**: new tenant-scoped `ClinicalTerm` entity (category `SYMPTOM` or `DISEASE`, text, who added or changed it and when) with repository, service and controller; a record of which tenants have received the starter list; starter list files under the backend's resources; `Permissions.CLINICAL_TERMS_MANAGE` added and seeded for the doctor and admin roles in `DataInitializer`; endpoints to list, add, add in bulk, edit and delete terms.
- **Frontend**: suggestion support added to `ClinicalTextField` (opt-in per box by category) and used by `DiagnosisTab` and `HistorySummaryCard`; new `features/settings` with a Settings page and Clinical terms section; new `/settings` route and menu item guarded by the new permission; term types and service.
- **Data**: Hibernate `ddl-auto=update` creates the new table; existing consultation and patient text is untouched.
- **Depends on**: `consultation-clinical-tabs` (the `ClinicalTextField` seam and the Preliminary Diagnosis tab) and `patient-context-panel` (History Summary).

## Open items

- **Starter list content**: the doctor-approved starter list will be supplied by the product owner. Until then a small sample list is used; replacing it must not need code changes.
