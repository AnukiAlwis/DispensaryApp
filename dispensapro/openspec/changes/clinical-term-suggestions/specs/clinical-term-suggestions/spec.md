## ADDED Requirements

### Requirement: Suggestions in the clinical boxes
The system SHALL offer word suggestions while typing in Presenting complaint and Examination findings (from the clinic's Symptoms list), and in Working diagnosis and History Summary (from the clinic's Diseases list). No other box SHALL show suggestions.

#### Scenario: Symptoms in the presenting complaint
- **WHEN** the doctor types "he" in Presenting complaint
- **THEN** a list headed "Symptoms" with matching symptoms such as "Headache" appears just below the line being typed, with the typed letters in bold and the first item highlighted

#### Scenario: Diseases in the working diagnosis
- **WHEN** the doctor types "diab" in Working diagnosis
- **THEN** matching diseases such as "Type 2 diabetes mellitus" appear, and no symptoms are listed

#### Scenario: Diseases in the History Summary
- **WHEN** a doctor edits the History Summary and types "hyp"
- **THEN** matching diseases such as "Hypertension" appear

#### Scenario: Other boxes unchanged
- **WHEN** the doctor types in Investigations, Treatments, Advice to patient, Social Summary or any notes box
- **THEN** no suggestion list appears

### Requirement: The typed entry drives the suggestions
Suggestions SHALL match the entry currently being typed: the text between the last comma, semicolon or line break before the cursor and the cursor, ignoring leading spaces. The list SHALL open once the entry has at least 2 characters, and SHALL close when a comma, semicolon or line break is typed.

#### Scenario: Second entry in the same box
- **WHEN** the box contains "Headache, fa" with the cursor at the end
- **THEN** suggestions match "fa" (for example "Fainting", "Fatigue"), not "Headache, fa"

#### Scenario: New line starts a new entry
- **WHEN** the doctor presses Enter for a new line and types "vo"
- **THEN** suggestions match "vo" (for example "Vomiting")

#### Scenario: Empty or one-letter entry
- **WHEN** the entry before the cursor is empty (for example right after a comma) or has only one character
- **THEN** no list is shown

### Requirement: Matching and ordering
Matching SHALL be case-insensitive. Words that start with the typed entry SHALL come first, then words in which a later word starts with the entry; each group sorted alphabetically. At most 8 suggestions SHALL be shown.

#### Scenario: Start of word first
- **WHEN** the Symptoms list has "Headache", "Head injury" and "Pain in the head" and the doctor types "head"
- **THEN** "Head injury" and "Headache" are listed before "Pain in the head"

#### Scenario: Case-insensitive
- **WHEN** the doctor types "HEAD"
- **THEN** the same suggestions appear as for "head"

#### Scenario: Limit
- **WHEN** more than 8 words match
- **THEN** only the first 8 by the ordering above are shown

#### Scenario: No match
- **WHEN** no word matches the entry
- **THEN** no word suggestions are shown (only the quick-add option, when allowed)

### Requirement: Picking a suggestion and carrying on
Picking a suggestion SHALL replace the typed entry with the word exactly as stored in the list, keep all other text in the box unchanged, place the cursor straight after the word and close the list, so the doctor can continue typing.

#### Scenario: Pick fills the entry
- **WHEN** the box contains "Headache, fa" and the doctor picks "Fainting"
- **THEN** the box contains "Headache, Fainting" with the cursor after "Fainting"

#### Scenario: Text after the cursor is kept
- **WHEN** the doctor edits in the middle of the box and picks a suggestion
- **THEN** only the entry before the cursor is replaced; text after the cursor is unchanged

#### Scenario: Picked text is saved like typed text
- **WHEN** a suggestion is picked
- **THEN** the box value is saved by the existing autosave exactly as if it had been typed

### Requirement: Free text is always allowed
The suggestion list SHALL never block or change what the doctor types. Words not in the list SHALL be accepted and saved as typed.

#### Scenario: Ignore the suggestions
- **WHEN** the list is open and the doctor keeps typing "Fainted twice this morning"
- **THEN** the text is kept exactly as typed and the list closes when nothing matches

### Requirement: Keyboard use
The suggestion list SHALL be usable without a mouse: Down and Up move the highlight, Enter or Tab picks the highlighted word, Escape closes the list. When the list is closed, Enter and Tab SHALL behave as normal in the box (Enter adds a line break).

#### Scenario: Pick with the keyboard
- **WHEN** the list is open, the doctor presses Down twice and then Enter
- **THEN** the second suggestion is picked and no line break is added

#### Scenario: Escape
- **WHEN** the list is open and the doctor presses Escape
- **THEN** the list closes and the text is unchanged

#### Scenario: Enter after a fully typed word
- **WHEN** the doctor has typed "Hypertension" in full and the list shows "Hypertension" highlighted
- **THEN** Enter adds a line break (nothing is picked again)

#### Scenario: Enter with no list
- **WHEN** no list is open and the doctor presses Enter
- **THEN** a line break is added as before

### Requirement: Quick add of a missing word
When the typed entry has at least 3 characters and does not exactly match a word in the list (ignoring case and surrounding spaces), users with `CLINICAL_TERMS_MANAGE` SHALL see an option "Add '<entry>' to Symptoms" (or Diseases, by box) as the last row of the list, after a divider. When there are no matching words that row SHALL NOT be highlighted, so Enter still adds a line break; the doctor reaches it with Down or a click. Choosing it SHALL add the entry to the clinic's list, show the confirmation "Added to Symptoms" (or Diseases), keep the text in the box, and close the list.

#### Scenario: Enter still starts a new line
- **WHEN** a doctor types "Asthma since childhood" (not in the list) in History Summary and presses Enter
- **THEN** a line break is added and nothing is added to the list

#### Scenario: Add a new symptom
- **WHEN** a doctor types "Red spots on arms" in Presenting complaint and chooses "Add 'Red spots on arms' to Symptoms"
- **THEN** the word is added to the clinic's Symptoms list, the box still contains "Red spots on arms", and the word is suggested in later consultations

#### Scenario: Already in the list
- **WHEN** the entry is "headache" and "Headache" is in the list
- **THEN** no quick-add option is shown

#### Scenario: Without permission
- **WHEN** a user without `CLINICAL_TERMS_MANAGE` types an unknown entry
- **THEN** no quick-add option is shown and the text is still accepted

#### Scenario: Add fails
- **WHEN** quick add fails (for example the server is unreachable)
- **THEN** an error message is shown and the text in the box is unchanged

### Requirement: Suggestions never get in the way
Loading the lists SHALL not delay opening the consultation or typing. If the lists cannot be loaded, the boxes SHALL work as plain text boxes.

#### Scenario: Lists unavailable
- **WHEN** the term lists fail to load
- **THEN** the boxes accept typing normally, no list appears, and no blocking error is shown

#### Scenario: Newly added word
- **WHEN** a word is added through quick add or the Settings page
- **THEN** it is suggested in the same browser session without a page reload
