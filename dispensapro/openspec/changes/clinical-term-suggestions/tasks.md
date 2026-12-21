## 1. Backend: data and starter list

- [x] 1.1 Add `ClinicalTerm` entity (category enum, term, termKey, created/updated by and at; unique tenant+category+termKey) and repository
- [x] 1.2 Add `ClinicalTermSeed` entity and repository (one row per seeded tenant)
- [x] 1.3 Add starter files `clinical-terms/symptoms.txt` and `diseases.txt` (sample until the approved list arrives)
- [x] 1.4 Add `ClinicalTermSeeder`; call it for every tenant from `DataInitializer` and for new tenants from `TenantServiceImpl.createTenant`

## 2. Backend: permission and API

- [x] 2.1 Add `Permissions.CLINICAL_TERMS_MANAGE`; seed it and grant it to DOCTOR and ADMIN once, when the permission is first created
- [x] 2.2 Add DTOs (term, add, bulk add, bulk result, update) with validation
- [x] 2.3 Add `ClinicalTermService` + impl: list, add, bulk add, update, delete; trimming, case-insensitive uniqueness, tenant isolation, author snapshots
- [x] 2.4 Add `ClinicalTermAlreadyExistsException` mapped to 409 in `GlobalExceptionHandler`
- [x] 2.5 Add `ClinicalTermController` (`/clinical-terms`) with the permission rules from the design
- [x] 2.6 Service and seeder tests: duplicate (case/space), same word in both lists, blank/too long, bulk counts incl. repeats, edit to duplicate, other tenant's id is not found, seeding once, deleted starter word not re-added, existing words kept

## 3. Frontend: shared term logic

- [x] 3.1 Add `features/settings/types.ts` and `services/clinicalTermService.ts`
- [x] 3.2 Add the term store (per-category cache, load once, update in place, subscribe)
- [x] 3.3 Add `termSuggest` helpers (current entry, matching and ordering, apply term) with unit tests

## 4. Frontend: suggestions while typing

- [x] 4.1 Build `SuggestingTextField` (caret tracking, 2-character threshold, popper under the caret line, highlight, bold matched letters, section label, keyboard footer)
- [x] 4.2 Keyboard and ARIA (combobox/listbox, active descendant, live region; ↑↓ wrap, Enter/Tab pick, Esc close)
- [x] 4.3 Quick add row (permission, exact-match check, not highlighted by default so Enter keeps its line break, success snackbar, failure and 409 handling)
- [x] 4.4 Add the `suggest` prop to `ClinicalTextField`; use it in `DiagnosisTab` (symptoms, symptoms, diseases) and `HistorySummaryCard` (diseases)
- [x] 4.5 Component tests: list opens after 2 letters, second entry after a comma, Enter picks and keeps other text, Esc closes, Enter adds a line break when closed, add row shown/hidden by permission and exact match

## 5. Frontend: Settings

- [x] 5.1 Add `/settings` route guarded by `CLINICAL_TERMS_MANAGE` and the Settings item in the sidebar
- [x] 5.2 Build `SettingsPage` with the section nav and the Clinical terms card (tabs with counts, search, A–Z table, footer)
- [x] 5.3 Row actions: inline edit with duplicate error, delete confirmation
- [x] 5.4 Add word dialog and Paste list dialog with result summary
- [x] 5.5 Empty and no-results states (no-results offers to add the searched word)
- [x] 5.6 Component tests for the Clinical terms section (search, add, duplicate error, paste result, delete)

## 6. Docs and verification

- [x] 6.1 Document how to replace the starter list and re-seed a clinic in `doc/Authentication-Operations.md`; add the endpoints to `doc/API-Documentation.md`
- [ ] 6.2 Manual: as doctor, type "fa" in Presenting complaint after "Headache, " and pick "Fainting" with Enter
- [ ] 6.3 Manual: quick add a new symptom; it is suggested in another box and appears on the Settings page
- [ ] 6.4 Manual: History Summary edit suggests diseases inside the narrow card
- [ ] 6.5 Manual: Settings as doctor and admin (add, edit, duplicate error, delete, paste); nurse and pharmacist see no Settings
