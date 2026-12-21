## Context

The consultation's clinical text boxes all render through `ClinicalTextField` (a thin `TextField` wrapper added by `consultation-clinical-tabs` as the seam for suggestions). History Summary (`patient-context-panel`) uses a plain `TextField` in edit mode. There is no settings area in the app yet. UI references: the "Term suggestion dropdown" component sheet, "Suggestions while typing: states", "Settings → Clinical terms" and "Dialogs and empty states" mockups supplied with this change.

## Goals / Non-Goals

**Goals:** fast word completion inside free-text, multi-entry boxes; per-tenant lists that doctors and admins maintain; a starter list loaded once per clinic.

**Non-Goals:** see the proposal (no ranking, no codes, no other boxes, no cross-clinic lists).

## Decisions

### Backend

- **Entity `ClinicalTerm`** (`clinical_term`): `id`, `tenant`, `category` (`SYMPTOM` | `DISEASE`), `term` (≤255, trimmed), `termKey` (lower-cased `term`, used for uniqueness), `createdById/createdByName/createdAt`, `updatedById/updatedByName/updatedAt`. Unique constraint on (`tenant_id`, `category`, `term_key`). Names are snapshots, like `PatientSummaryEdit`. Deletes are hard deletes: nothing references a term, saved notes hold plain text.
- **Entity `ClinicalTermSeed`** (`clinical_term_seed`): one row per tenant that has received the starter list (`tenant` unique, `seededAt`). Its presence, not the term count, decides whether to seed, so deleted starter words are never re-added.
- **Starter files**: `src/main/resources/clinical-terms/symptoms.txt` and `diseases.txt`, one word per line, blank lines and `#` comments ignored. Replacing the approved list means replacing these files. Until the approved list is supplied they hold a short sample.
- **`ClinicalTermSeeder`** seeds a tenant (skip if a seed row exists; insert starter words whose key is not already present; write the seed row). Called from `DataInitializer` for every tenant on startup and from `TenantServiceImpl.createTenant` for new tenants.
- **API** (`/clinical-terms`):
  - `GET ?category=` → all terms of the tenant (optionally one category), sorted A–Z. `CONSULT_VIEW`, `PATIENT_VIEW` or `CLINICAL_TERMS_MANAGE`.
  - `POST {category, term}` → 201 with the term; 409 on duplicate.
  - `POST /bulk {category, terms[]}` (≤ 2000 lines) → `{added[], skippedCount, skipped[]}`; skips blank, too long and duplicate (including repeats inside the request).
  - `PUT /{id} {term}` → updated term; 409 on duplicate; 404 for another tenant's id.
  - `DELETE /{id}` → 204; 404 for another tenant's id.
  - All writes require `CLINICAL_TERMS_MANAGE`.
- **Permission**: `Permissions.CLINICAL_TERMS_MANAGE`, seeded in `DataInitializer`. Existing system roles are never re-synced by the initializer, so the permission is granted to the `DOCTOR` and `ADMIN` roles **once, at the moment the permission row is first created**. A later removal by an administrator is therefore respected.
- **Errors**: `ClinicalTermAlreadyExistsException` → 409 `{error: "… is already in the list"}`; validation → 400.

### Frontend

- **Term store** (`features/settings/store/clinicalTermStore.ts`): a small module-level cache per category with subscribe/notify, read via `useSyncExternalStore`. Lists are loaded once per session on first use (quiet request, no snackbar on failure), and updated in place after quick add or any Settings change, so new words are suggested without reload. Lists are a few thousand words at most, so filtering happens in the browser.
- **Pure helpers** (`features/settings/utils/termSuggest.ts`): `currentEntry(text, caret)` (text after the last `,`, `;` or line break, leading spaces skipped), `matchTerms(terms, query, 8)` (case-insensitive; prefix matches first, then word-start matches, each A–Z), `applyTerm(text, entryStart, caret, term)` → new text and caret. Unit-tested.
- **`SuggestingTextField`** (`features/consults/components/ClinicalTabs/`), used by `ClinicalTextField` when a `suggest="SYMPTOM" | "DISEASE"` prop is given; without it `ClinicalTextField` is unchanged.
  - Tracks the caret on change/select/click; opens when the current entry has ≥ 2 characters and the box is focused.
  - Positions a `Popper` under the caret line using a mirror-element caret measurement; left edge at the start of the current entry; 272px wide, shrinking to the field width in narrow cards (History Summary).
  - Combobox semantics: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`; list `role="listbox"`; options `role="option"`. A polite live region announces "3 suggestions" and "Added to Symptoms".
  - Keys while open: ↑/↓ (wrap), Enter/Tab pick, Esc close (stops propagation so dialogs stay open). When closed, keys behave normally.
  - Picking replaces only the current entry, calls the field's `onChange` with the new value (so existing autosave applies), and restores the caret after the word.
  - Add row (permission `CLINICAL_TERMS_MANAGE`, entry ≥ 3 characters, no exact match): last row after a divider; never highlighted by default (with no matches nothing is highlighted, so Enter keeps adding a line break in these multi-line boxes; ↓ or a click reaches it). If the doctor keeps typing while the word is being saved, the box text is left alone. On success: store updated, entry replaced by the saved word, `showSnackbar("Added to Symptoms")`. On failure: error snackbar, text untouched. A 409 means another doctor added it meanwhile: reload the list and treat it as added.
  - List rows keep focus in the text box (`onMouseDown` prevents default).
- **History Summary**: its edit `TextField` becomes `ClinicalTextField suggest="DISEASE"`.
- **Settings** (`features/settings/pages/SettingsPage.tsx`, route `/settings`, guarded by `CLINICAL_TERMS_MANAGE`): left section nav ("Consultation → Clinical terms", room for more), Clinical terms card with "Doctors and admins only" chip, Symptoms/Diseases tabs with counts, search, Paste list, Add word, A–Z table (Word, Added by · date), edit/delete on row hover and keyboard focus, inline edit with "Already in the list" error, delete confirmation, add dialog, paste dialog (commas or new lines, word count, result "n added · m skipped"), empty and no-results states (no-results offers to add the searched word). Footer "Showing n of m · A–Z".
- **Sidebar**: "Settings" item with a gear icon at the bottom of the menu, shown with `<Can permission="CLINICAL_TERMS_MANAGE">`.

## Risks / Trade-offs

- [Caret positioning in a textarea is approximate in edge cases (very long unbroken words)] → mirror measurement covers normal text; the list never covers the typed line because it opens below it.
- [Whole lists loaded into the browser] → fine for thousands of words; if lists grow far beyond that, add server-side search behind the same store API.
- [Granting the permission only when first created] → databases where the permission already exists but roles lack it need an admin to grant it; acceptable since this is a new permission.
- [Starter list not yet supplied] → sample words ship now; the approved list is a file swap. Clinics already seeded with the sample will not receive the new list automatically; to reload, delete that tenant's `clinical_term_seed` row (documented in `doc/Authentication-Operations.md`).

## Open Questions

- None blocking. Approved starter list content pending from the product owner.
