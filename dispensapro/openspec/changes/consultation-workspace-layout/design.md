## Context

- `ConsultsPage.tsx` (~490 lines) mixes resume logic, data loading and a stacked render. UI uses MUI with `SectionCard` and `PageHeader`.
- The target design shows a main column plus a right context column, a folder-tab panel, and a bottom action bar. Colours follow the existing brand tokens (brand-050/600/700 equivalents in the MUI theme).
- Bill calculation state already exists in `BillingSection` / `useBilling`; the action bar needs to know whether the bill is calculated and current.

## Goals / Non-Goals

**Goals:**
- A reusable layout shell: tabs, step footer, action bar, responsive columns.
- Tab state preserved across switches and Previous/Next.
- Print output limited to filled sections.

**Non-Goals:**
- The content of the new tabs (see `consultation-clinical-tabs`).
- The right-column widgets (see `patient-context-panel`).
- Draft persistence mechanics (see `consultation-draft-persistence`).

## Decisions

**1. CSS grid layout with a container-width breakpoint.**
Use `grid-template-columns: minmax(0, 1fr) 380px` and collapse to one column below 1100px *content width*. Use a container query (or a `ResizeObserver` on the workspace) rather than the viewport breakpoint, because the sidebar changes available width. Alternative: MUI `Grid` with viewport breakpoints. Rejected: the sidebar makes viewport width misleading.

**2. Tabs are always mounted; hidden ones are visually hidden.**
All five panels stay mounted and non-active ones use `hidden`. This preserves local state (scroll, uncommitted input) without lifting everything. Server-backed data (draft, items) is still the source of truth. Alternative: unmount and rely on the store. Rejected: loses uncommitted input and causes refetch flicker.

**3. Custom folder-style tab component rather than stock MUI Tabs styling.**
A small `ConsultationTabs` component (ARIA `tablist`/`tab`/`tabpanel`, arrow-key navigation). Active tab: surface background, brand-600 outline, brand-700 label, no bottom border so it joins the panel. Inactive: sunken surface, muted ink. Numbers 1–5 and outline icons. Step footer derives "Step n of 5" from the active index.

**4. Action bar reads a single `canComplete` selector.**
`canComplete = billCalculated && !billStale && !saving && !saveFailed && !cascadeRunning`. The helper text under the bar maps each false case to a message (e.g. "Calculate the bill to complete this consultation."). Alternative: each button computing its own state. Rejected: duplicate logic.

**5. Print via a dedicated component and `@media print`.**
`PrintableConsultation` renders only: patient name, age, phone, visit time, then each section that has content. Section emptiness is decided by one pure function (`hasContent(section)`) so the rule is testable. Triggered with `window.print()`; the rest of the app is hidden in print CSS. Print flushes the draft first so output matches saved data. Alternative: server-side PDF. Rejected for now: heavier and not required.

## Risks / Trade-offs

- [Always-mounted tabs increase render cost] → panels are small forms; memoise heavy tables.
- [Print differs between browsers] → keep print CSS simple (single column, no fixed positioning).
- [Container queries support] → fall back to `ResizeObserver` if needed.
- [ConsultsPage refactor risk] → extract layout first with no behaviour change, then wire new tabs.

## Migration Plan

1. Extract layout components and render existing sections inside them.
2. Swap in new tabs as the other changes land.
3. No data migration; rollback is a revert of the page component.
## Decisions on previously open questions

**6. Print after completion.**
Yes. The success modal shows a Print button. After completion the printout is built from the saved consultation record (not live form state), through the same `PrintableConsultation` component, so output is identical before and after completion.

**7. Paper size and header.**
A4 portrait with 15 mm margins. The header shows the clinic name (the tenant name, text only) above the patient basics. No logo in this version (a logo can be added later without layout change). The date shown is the visit time.

**8. What never prints.**
Billing amounts (doctor fee, treatment fees, medicine costs, totals, discounts) are never printed on the consultation printout, matching the existing requirement to hide billing amounts. Treatment names and notes print; their fees do not.

**9. Outside Prescription page.**
The Outside Prescription section starts on its own page (`page-break-before: always`) so it can be handed to the patient separately from the rest of the summary.

## Open Questions

- None blocking.
