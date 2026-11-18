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

/** Keys a global shortcut can end with (`KeyboardEvent.code`, the names Rust's parser knows). */
const MAIN_KEY =
  /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2])|Space|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Insert|Home|End|PageUp|PageDown)$/;
const FUNCTION_KEY = /^F(?:[1-9]|1[0-2])$/;
const MODIFIER_KEY = /^(?:Control|Alt|Shift|Meta)(?:Left|Right)$/;

export type ShortcutCapture = { kind: 'waiting' } | { kind: 'invalid' } | { kind: 'shortcut'; shortcut: string };

/**
 * A key press while recording the look-up shortcut (Settings, US-22) → the shortcut, in the
 * form Rust registers ("Ctrl+Shift+KeyD": physical key, modifiers in this order).
 * Allowed: Ctrl or Alt (not both: Ctrl+Alt is AltGr on AZERTY), with Shift or with F1–F12,
 * so it cannot take a plain Ctrl+letter (Ctrl+C is how the app reads the selection).
 * No Windows key: Windows keeps most of those combinations.
 */
export function shortcutFromEvent(e: KeyInfo): ShortcutCapture {
  if (MODIFIER_KEY.test(e.code)) return { kind: 'waiting' };
  const oneOfCtrlAlt = e.ctrlKey !== e.altKey;
  const allowed = oneOfCtrlAlt && !e.metaKey && MAIN_KEY.test(e.code) && (e.shiftKey || FUNCTION_KEY.test(e.code));
  if (!allowed) return { kind: 'invalid' };
  const parts = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.code].filter(Boolean);
  return { kind: 'shortcut', shortcut: parts.join('+') };
}

/** A saved shortcut that `shortcutFromEvent` could have produced. */
export function isValidShortcut(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const parts = value.split('+');
  const code = parts.pop() ?? '';
  const has = (name: string) => parts.includes(name);
  const capture = shortcutFromEvent({ code, ctrlKey: has('Ctrl'), altKey: has('Alt'), shiftKey: has('Shift'), metaKey: false });
  return capture.kind === 'shortcut' && capture.shortcut === value;
}
