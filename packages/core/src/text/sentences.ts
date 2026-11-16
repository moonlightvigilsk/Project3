/**
 * Sentences and lookup text in plain strings (US-02, US-06, US-17): no DOM. Moved from
 * extension/src/lib/selection/selection-info.ts in US-20; reading the page selection stays there.
 */

/** Maximum number of words a selection may contain to be offered for lookup. */
export const MAX_LOOKUP_WORDS = 5;
/** Hard cap on characters, so a long "word" (URL, hash...) is not offered. */
export const MAX_LOOKUP_CHARS = 60;

/** Longest context sentence kept; longer ones are cut around the selection. */
export const MAX_CONTEXT_CHARS = 300;

/** Abbreviations whose final dot does not end a sentence ("M. Dupont", "etc. et"). */
const ABBREVIATIONS = new Set([
  'm', 'mm', 'mme', 'mmes', 'mlle', 'mlles', 'dr', 'pr', 'me', 'st', 'ste', 'etc', 'cf', 'p', 'pp',
  'av', 'apr', 'env', 'ex', 'fig', 'n', 'no', 'vol', 'chap', 'éd', 'mr', 'mrs', 'ms', 'jr', 'vs',
]);

function endsSentence(text: string, i: number): boolean {
  const ch = text[i];
  if (ch === '\n') return true;
  if (!/[.!?…]/.test(ch)) return false;
  // Must be followed by space/end (closing quotes and brackets allowed in between).
  let j = i + 1;
  while (j < text.length && /[.!?…»"”’)\]]/.test(text[j])) j++;
  if (j < text.length && !/\s/.test(text[j])) return false; // "3.14", "fr.wiktionary"
  if (ch === '.') {
    const word = /([\p{L}]+)$/u.exec(text.slice(Math.max(0, i - 12), i))?.[1];
    if (word && (ABBREVIATIONS.has(word.toLowerCase()) || word.length === 1)) return false;
  }
  return true;
}

/**
 * Bounds [from, to) of the sentence of `text` containing [start, end) (start may equal
 * end: a caret). Bounded by . ! ? … (not abbreviations or decimals) or a line break; the
 * final punctuation and closing quotes are included.
 */
export function sentenceBounds(text: string, start: number, end: number): { from: number; to: number } {
  let from = start;
  while (from > 0 && !endsSentence(text, from - 1)) from--;
  // The previous sentence's closing quote (French style "là. »") is not part of this one.
  while (from < start && /[\s  »”"’)\]]/.test(text[from])) from++;
  let to = end;
  while (to < text.length && !endsSentence(text, to)) to++;
  // Keep the final punctuation and closing quotes, also after a French space ("là. »").
  while (to < text.length && /[.!?…»"”’)\]]/.test(text[to])) to++;
  const closing = /^[   ]*[»”"’)\]]+/.exec(text.slice(to));
  if (closing) to += closing[0].length;
  return { from, to };
}

/**
 * Sentence of `text` containing [start, end): bounded by . ! ? … (not abbreviations or
 * decimals) or a line break, whitespace collapsed, cut to MAX_CONTEXT_CHARS around the
 * selection. Null when there is no sentence beyond the selection itself.
 */
export function extractSentence(text: string, start: number, end: number): string | null {
  if (start < 0 || end > text.length || start >= end) return null;
  const { from, to } = sentenceBounds(text, start, end);

  const before = text.slice(from, start).replace(/\s+/g, ' ').trimStart();
  const selected = text.slice(start, end).replace(/\s+/g, ' ');
  const after = text.slice(end, to).replace(/\s+/g, ' ').trimEnd();
  let sentence = before + selected + after;
  if (sentence.trim() === selected.trim()) return null;
  if (sentence.length > MAX_CONTEXT_CHARS) {
    const room = Math.max(0, MAX_CONTEXT_CHARS - selected.length);
    const left = Math.min(before.length, Math.floor(room / 2));
    const right = Math.min(after.length, room - left);
    sentence =
      (left < before.length ? '…' : '') +
      before.slice(before.length - left) +
      selected +
      after.slice(0, right) +
      (right < after.length ? '…' : '');
  }
  return sentence.trim();
}

/**
 * Normalizes the raw selection and returns it if it is a plausible word or short
 * phrase to look up: 1..MAX_LOOKUP_WORDS words, a single line, at least one letter.
 */
export function toLookupText(raw: string): string | null {
  const text = raw.replace(/ /g, ' ').trim();
  if (!text || text.length > MAX_LOOKUP_CHARS) return null;
  if (/[\r\n]/.test(text)) return null;
  if (!/\p{L}/u.test(text)) return null;
  const words = text.split(/\s+/);
  if (words.length > MAX_LOOKUP_WORDS) return null;
  return text;
}

/** Longest selection offered to the chat panel ("Ask about this sentence"). */
export const MAX_SENTENCE_WORDS = 120;
export const MAX_SENTENCE_CHARS = 800;

/** Normalizes a selection too long for the word lookup but short enough to discuss. */
export function toSentenceText(raw: string): string | null {
  const text = raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || text.length > MAX_SENTENCE_CHARS) return null;
  if (!/\p{L}/u.test(text)) return null;
  const words = text.split(' ').length;
  if (words <= MAX_LOOKUP_WORDS || words > MAX_SENTENCE_WORDS) return null;
  return text;
}
