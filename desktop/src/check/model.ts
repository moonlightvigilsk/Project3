import type { GrammarSuggestion } from '@project3/core/types';

/**
 * The checked text cut into plain runs and runs with a suggestion, for showing the
 * underlines (US-21). `suggestions` come from `resolveSuggestions`: sorted, no overlaps,
 * indices in `text`.
 */
export type Piece = { kind: 'text'; text: string } | { kind: 'issue'; text: string; suggestion: GrammarSuggestion };

export function pieces(text: string, suggestions: readonly GrammarSuggestion[]): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const s of [...suggestions].sort((a, b) => a.startIndex - b.startIndex)) {
    if (s.startIndex < at || s.endIndex > text.length) continue; // overlapping or out of range: not shown
    if (s.startIndex > at) out.push({ kind: 'text', text: text.slice(at, s.startIndex) });
    out.push({ kind: 'issue', text: text.slice(s.startIndex, s.endIndex), suggestion: s });
    at = s.endIndex;
  }
  if (at < text.length) out.push({ kind: 'text', text: text.slice(at) });
  return out;
}

export interface Checked {
  text: string;
  suggestions: GrammarSuggestion[];
}

/**
 * Applies one suggestion: the text gets its replacement, the suggestions after it move by
 * the change in length, and any suggestion that no longer matches its text is dropped.
 */
export function applySuggestion(checked: Checked, id: string): Checked {
  const s = checked.suggestions.find((x) => x.id === id);
  if (!s || checked.text.slice(s.startIndex, s.endIndex) !== s.original) return checked;
  const text = checked.text.slice(0, s.startIndex) + s.replacement + checked.text.slice(s.endIndex);
  const delta = s.replacement.length - (s.endIndex - s.startIndex);
  const suggestions: GrammarSuggestion[] = [];
  for (const o of checked.suggestions) {
    if (o.id === id) continue;
    if (o.endIndex <= s.startIndex) suggestions.push(o);
    else if (o.startIndex >= s.endIndex) suggestions.push({ ...o, startIndex: o.startIndex + delta, endIndex: o.endIndex + delta });
  }
  return { text, suggestions: suggestions.filter((o) => text.slice(o.startIndex, o.endIndex) === o.original) };
}

/** Applies every suggestion ("Fix all"). */
export function applyAll(checked: Checked): Checked {
  let current = checked;
  // From the end, so earlier indices do not move.
  for (const s of [...checked.suggestions].sort((a, b) => b.startIndex - a.startIndex)) current = applySuggestion(current, s.id);
  return current;
}
