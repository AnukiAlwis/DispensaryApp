## 1. Layout shell

- [x] 1.1 Create `ConsultationWorkspace` layout component with a two-column grid and a 1100px container-width collapse
- [x] 1.2 Move patient card, Current Consultation, Billing and action bar into the left column and mount a placeholder right column
- [x] 1.3 Update page title/subtitle copy and add the draft saved indicator slot in the header

## 2. Folder tabs

- [x] 2.1 Create `ConsultationTabs` (ARIA tablist/tab/tabpanel, numbered, outline icons, folder styling, arrow-key support)
- [x] 2.2 Keep all five panels mounted and hide inactive ones
- [x] 2.3 Create `TabPanelFooter` with Previous / "Step n of 5" / Next and disabled states at the ends
- [x] 2.4 Mount the existing Prescription Builder inside the Prescription tab and placeholders in the others

## 3. Action bar

- [x] 3.1 Create `ActionBar` with Print, Save draft and Complete consultation
- [x] 3.2 Add `canComplete` selector (bill calculated, not stale, no pending/failed save, not running) and helper text per blocked reason
- [x] 3.3 Replace the old "Complete Consultation & Send Prescription" button and keep the completion modal

## 4. Print

- [x] 4.1 Add pure `hasContent` helpers per section (trim text, ignore empty lists)
- [x] 4.2 Create `PrintableConsultation` showing name, age, phone, visit time, then only non-empty sections
- [x] 4.3 Add `@media print` styles hiding chrome and enforcing a single column
- [x] 4.4 Wire Print to flush the draft, then call `window.print()`
- [x] 4.5 Unit tests for `hasContent` and the printable section selection
- [x] 4.6 Show the clinic (tenant) name in the print header; set `@page { size: A4 portrait; margin: 15mm }`
- [x] 4.7 Start the Outside Prescription section on a new page and never render billing amounts or treatment fees
- [x] 4.8 Add a Print button to the completion success modal that prints from the saved record

## 5. Verification

- [x] 5.1 Manual: resize below 1100px and confirm the right column stacks (browser-verified: content 1549px wide at a 1920px window, 929px at 1300px, stacked below the breakpoint)
- [x] 5.2 Manual: type in a tab, switch tabs and back — content is kept (browser-verified, including arrow-key navigation and save-on-tab-switch)
- [x] 5.3 Manual: print with only some sections filled — empty ones are absent (browser-verified: diagnosis only, then diagnosis + prescription)
- [x] 5.4 Manual: complete a consultation and print from the success modal — output matches the saved data (browser-verified: re-fetches the saved draft and items after completion)
- [x] 5.5 Manual: print with outside items and a priced treatment — outside items start a new page and no fee appears (verified at CSS level only: A4 setup and page-break rule checked in print media, and unit tests prove the print model has no money fields; the outside-prescription and treatment tabs are placeholders until consultation-clinical-tabs)
