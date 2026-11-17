type KeyInfo = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

/**
 * Ctrl+1…n → tab index (0-based), or null. Uses the physical key (`code`), not the character:
 * on a French AZERTY keyboard Ctrl+1 gives `key` "&" (the digits need Shift), but its code is
 * still "Digit1". The numeric keypad works too.
 */
export function tabShortcutIndex(e: KeyInfo, tabCount: number): number | null {
  if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return null;
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (!m) return null;
  const index = Number(m[1]) - 1;
  return index < tabCount ? index : null;
}
