import {
  ChangeEvent,
  FocusEvent,
  KeyboardEvent,
  SyntheticEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Box, Divider, Paper, Popper, TextField, TextFieldProps } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { CATEGORY_LABEL, TermCategory } from "../../../settings/types";
import { clinicalTermStore, useClinicalTerms } from "../../../settings/store/clinicalTermStore";
import { useCanManageTerms } from "../../../settings/hooks/useCanManageTerms";
import { isConflict } from "../../../settings/utils/apiErrors";
import {
  MIN_ADD_LENGTH,
  MIN_QUERY_LENGTH,
  applyTerm,
  currentEntry,
  hasExactTerm,
  matchTerms,
  splitMatch,
} from "../../../settings/utils/termSuggest";
import { caretPosition } from "../../../settings/utils/caretPosition";
import { showSnackbar } from "../../../../utils/showSnackbar";

export type SuggestingTextFieldProps = TextFieldProps & { category: TermCategory };

type Item = { kind: "term"; term: string } | { kind: "add"; term: string };

const LIST_WIDTH = 272;

/** A zero-width rectangle for the popper's virtual anchor (plain object: DOMRect is missing in some environments). */
const rect = (left: number, top: number, height: number) =>
  ({ left, top, right: left, bottom: top + height, width: 0, height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

/**
 * A clinical text box that suggests words from the clinic's Symptoms or Diseases list for the entry
 * being typed (text after the last comma, semicolon or line break). Picking a word fills in that
 * entry and the doctor keeps typing; anything can still be typed freely.
 */
export default function SuggestingTextField({ category, ...props }: SuggestingTextFieldProps) {
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [adding, setAdding] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const canAdd = useCanManageTerms();
  // Load the list on first focus only: no request until a doctor actually types in a suggesting box.
  const { terms } = useClinicalTerms(category, focused);
  const words = useMemo(() => terms.map((t) => t.term), [terms]);
  const label = CATEGORY_LABEL[category];

  const value = String(props.value ?? "");
  const entry = caret === null ? null : currentEntry(value, caret);
  const query = entry?.query ?? "";
  const typed = query.trim();

  const items: Item[] = useMemo(() => {
    if (typed.length < MIN_QUERY_LENGTH) return [];
    const list: Item[] = matchTerms(words, typed).map((term) => ({ kind: "term", term }));
    if (canAdd && typed.length >= MIN_ADD_LENGTH && !hasExactTerm(words, typed)) list.push({ kind: "add", term: typed });
    return list;
  }, [words, typed, canAdd]);

  const open = focused && !dismissed && !props.disabled && items.length > 0;
  const matchCount = items.filter((i) => i.kind === "term").length;

  // With matches the first is highlighted, so Enter picks it. With only the Add row nothing is
  // highlighted, so Enter still starts a new line; the doctor reaches Add with ↓ or a click.
  useEffect(() => setHighlight(matchCount > 0 ? 0 : -1), [typed, matchCount]);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    if (open) setAnnouncement(matchCount === 1 ? "1 suggestion" : `${matchCount} suggestions`);
  }, [open, matchCount]);

  const syncCaret = () => {
    const el = inputRef.current;
    if (el) setCaret(el.selectionStart ?? el.value.length);
  };

  const emitChange = (next: string) => {
    const target = { value: next } as HTMLInputElement;
    props.onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLInputElement>);
  };

  const insert = (term: string) => {
    if (!entry || caret === null) return;
    const next = applyTerm(value, entry.start, caret, term);
    emitChange(next.text);
    setCaret(next.caret);
    setDismissed(true);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(next.caret, next.caret);
      }
    });
  };

  const addWord = async (term: string) => {
    if (adding) return;
    const before = value;
    setAdding(true);
    try {
      const saved = await clinicalTermStore.add(category, term);
      // If the doctor kept typing while the word was saved, leave their text alone.
      if (valueRef.current === before) insert(saved.term);
      setAnnouncement(`Added to ${label}`);
      showSnackbar(`Added to ${label}`, { severity: "success", duration: 3000 });
    } catch (error) {
      if (isConflict(error)) {
        // Another doctor added it meanwhile: it is in the list, so treat it as added.
        await clinicalTermStore.load(category, true);
        if (valueRef.current === before) insert(term);
      } else {
        showSnackbar(`Could not add the word to ${label}. Please try again.`, { severity: "error" });
      }
    } finally {
      setAdding(false);
    }
  };

  const pick = (item: Item) => {
    if (item.kind === "term") insert(item.term);
    else void addWord(item.term);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setHighlight((h) => (h < 0 ? (step > 0 ? 0 : items.length - 1) : (h + step + items.length) % items.length));
        return;
      }
      const current = highlight >= 0 ? items[highlight] : undefined;
      // A fully typed word needs no picking: Enter keeps its line break (and Tab moves on).
      const alreadyTyped = current?.kind === "term" && current.term.toLowerCase() === typed.toLowerCase();
      if ((e.key === "Enter" || e.key === "Tab") && current && !alreadyTyped) {
        e.preventDefault();
        pick(current);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation(); // keep an enclosing dialog open
        setDismissed(true);
        return;
      }
    }
    props.onKeyDown?.(e);
  };

  // The list opens under the caret's line, left-aligned with the start of the current entry.
  const anchor = useMemo(
    () => ({
      getBoundingClientRect: () => {
        const el = inputRef.current;
        if (!el || !entry) return rect(0, 0, 0);
        const box = el.getBoundingClientRect();
        const start = caretPosition(el, entry.start);
        const line = caretPosition(el, caret ?? entry.start);
        const maxLeft = Math.max(0, box.width - Math.min(LIST_WIDTH, box.width));
        const left = box.left + Math.min(Math.max(0, start.left), maxLeft);
        return rect(left, box.top + line.top, line.height);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entry?.start, caret, value]
  );

  const fieldWidth = rootRef.current?.getBoundingClientRect().width || LIST_WIDTH;
  const listWidth = Math.min(LIST_WIDTH, fieldWidth);
  const optionId = (i: number) => `${listId}-option-${i}`;
  const onlyAdd = matchCount === 0;

  return (
    <>
      <TextField
        fullWidth
        size="small"
        {...props}
        ref={rootRef}
        inputRef={inputRef}
        onChange={(e) => {
          props.onChange?.(e);
          setCaret((e.target as HTMLInputElement).selectionStart ?? e.target.value.length);
          setDismissed(false);
        }}
        onSelect={(e: SyntheticEvent<HTMLDivElement>) => {
          syncCaret();
          props.onSelect?.(e);
        }}
        onClick={(e) => {
          syncCaret();
          props.onClick?.(e);
        }}
        onFocus={(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          setFocused(true);
          syncCaret();
          props.onFocus?.(e);
        }}
        onBlur={(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          setFocused(false);
          setDismissed(false);
          props.onBlur?.(e);
        }}
        onKeyDown={handleKeyDown}
        inputProps={{
          ...props.inputProps,
          role: "combobox",
          "aria-autocomplete": "list",
          "aria-expanded": open,
          "aria-controls": open ? listId : undefined,
          "aria-activedescendant": open && highlight >= 0 ? optionId(highlight) : undefined,
        }}
      />

      <Box
        aria-live="polite"
        sx={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}
      >
        {announcement}
      </Box>

      <Popper
        open={open}
        anchorEl={anchor}
        placement="bottom-start"
        modifiers={[
          { name: "offset", options: { offset: [0, 6] } },
          { name: "flip", enabled: false },
          { name: "hide", enabled: false },
        ]}
        sx={{ zIndex: (theme) => theme.zIndex.modal + 1 }}
      >
        <Paper
          elevation={0}
          sx={{
            width: listWidth,
            borderRadius: 2,
            border: 1,
            borderColor: "divider",
            boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
            overflow: "hidden",
          }}
          // Keep focus in the text box while clicking the list.
          onMouseDown={(e) => e.preventDefault()}
        >
          <Box
            aria-hidden
            sx={{ px: 1.5, pt: 1.25, pb: 0.75, fontSize: 11, lineHeight: "16px", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6B768A" }}
          >
            {label}
          </Box>
          <Box component="ul" role="listbox" id={listId} aria-label={label} sx={{ listStyle: "none", m: 0, p: 0, px: 0.5, pb: 0.5 }}>
            {items.map((item, i) => {
              const active = i === highlight;
              if (item.kind === "add") {
                return (
                  <Box key="add" component="li" role="presentation">
                    {!onlyAdd && <Divider sx={{ my: 0.5, mx: -0.5 }} />}
                    <Box
                      role="option"
                      id={optionId(i)}
                      aria-selected={active}
                      onMouseEnter={() => setHighlight(i)}
                      onClick={() => pick(item)}
                      sx={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 1,
                        minHeight: 36,
                        px: 1.5,
                        py: 1,
                        borderRadius: 1,
                        cursor: "pointer",
                        fontSize: 14,
                        lineHeight: "20px",
                        fontWeight: 500,
                        color: "#0D47A1",
                        bgcolor: active ? "#EAF1FD" : "transparent",
                        opacity: adding ? 0.6 : 1,
                      }}
                    >
                      <AddIcon sx={{ fontSize: 18, mt: "1px" }} />
                      <span>
                        Add ‘{item.term}’ to {label}
                      </span>
                    </Box>
                  </Box>
                );
              }
              const [before, match, after] = splitMatch(item.term, typed);
              return (
                <Box
                  key={item.term}
                  component="li"
                  role="option"
                  id={optionId(i)}
                  aria-selected={active}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pick(item)}
                  sx={{
                    minHeight: 36,
                    px: 1.5,
                    py: 1,
                    borderRadius: 1,
                    cursor: "pointer",
                    fontSize: 14,
                    lineHeight: "20px",
                    color: active ? "#0D47A1" : "#172036",
                    bgcolor: active ? "#EAF1FD" : "transparent",
                    overflowWrap: "anywhere",
                  }}
                >
                  {before}
                  <Box component="span" sx={{ fontWeight: 700 }}>
                    {match}
                  </Box>
                  {after}
                </Box>
              );
            })}
          </Box>
          <Box
            aria-hidden
            sx={{ px: 1.5, py: 0.75, fontSize: 12, lineHeight: "16px", color: "#4F5B70", bgcolor: "#F8FAFD", borderTop: 1, borderColor: "divider" }}
          >
            {onlyAdd ? "↓ then Enter to add · Esc to close" : "↑↓ to move · Enter to pick · Esc to close"}
          </Box>
        </Paper>
      </Popper>
    </>
  );
}
