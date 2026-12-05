## Why

The consultation page is a single stack of cards (notes, prescription, billing, one big Complete button). The new design organises the visit into a two-column workspace with a folder-style tab panel, so the doctor can move freely between sections and see patient context beside the work. This change provides the layout shell, navigation and action bar that the other changes plug into.

## What Changes

- Replace the single-column page with a **two-column workspace**: left column (patient card, Current Consultation, Billing & Discounts, action bar) and right column (patient context). Below ~1100px content width the right column stacks under the left.
- Add a **Current Consultation panel** with five numbered, folder-style tabs: Preliminary Diagnosis, Investigations, Treatments, Prescription, Outside Prescription. Rounded-top tabs on a shared baseline with outline icons; the active tab is open at the bottom and joins the panel. Footer has Previous / "Step n of 5" / Next.
- Tab switching is free and **state is kept** (tabs are views, not steps).
- Add a bottom **action bar**: Print, Save draft, Complete consultation. Complete is disabled until the bill is calculated and up to date; a helper line explains why.
- Add the **Print view**: patient name, age, phone and visit time, followed by only the consultation sections the doctor actually filled in.
- Print is also available from the **completion success modal**, so the printout can be produced after the consultation is closed (from the saved record).
- Update the page subtitle and header to the new copy ("Review the patient, record this consultation, and complete it.").

## Capabilities

### New Capabilities
- `consultation-workspace-layout`: Two-column responsive workspace, folder tabs with step navigation, and the action bar.
- `consultation-print`: Printable consultation summary showing patient basics and only the completed sections.

### Modified Capabilities
<!-- openspec/specs/ has no spec files yet. -->

## Impact

- **Frontend only**: `ConsultsPage.tsx` restructured; new `ConsultationTabs`, `TabPanelFooter`, `ActionBar`, `PrintableConsultation` components; print stylesheet (`@media print`).
- Existing `PrescriptionBuilder` and `BillingSection` are mounted inside the new layout without behaviour change here (their redesign is in `consultation-clinical-tabs`).
- Depends on `consultation-draft-persistence` for Save draft / saved indicator and on `consultation-clinical-tabs` / `patient-context-panel` for tab and panel content (placeholders are acceptable until those land).
