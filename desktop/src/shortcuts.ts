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

/** A global shortcut as Rust keeps it ("Ctrl+Shift+KeyD", key codes) → as people read it ("Ctrl+Shift+D"). */
export function formatShortcut(shortcut: string): string {
  return shortcut
    .split('+')
    .map((part) => part.replace(/^Key([A-Z])$/, '$1').replace(/^(?:Digit|Numpad)(\d)$/, '$1'))
    .join('+');
}
