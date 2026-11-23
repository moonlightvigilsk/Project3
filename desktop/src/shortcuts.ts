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

/**
 * Keys a global shortcut can end with: names Rust's parser knows and registers as a fixed Windows
 * virtual key (`Code::KeyA` → VK_A in global-hotkey). Same list as `is_allowed` in
 * src-tauri/src/shortcut.rs. No punctuation: those virtual keys sit on different keys in each layout.
 */
const MAIN_KEY = /^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-2])|Space|Insert|Home|End|PageUp|PageDown)$/;
const FUNCTION_KEY = /^F(?:[1-9]|1[0-2])$/;
const MODIFIER_KEY = /^(?:Control|Alt|Shift|Meta)(?:Left|Right)$/;
const OTHER_KEYS: Record<number, string> = { 0x20: 'Space', 0x21: 'PageUp', 0x22: 'PageDown', 0x23: 'End', 0x24: 'Home', 0x2d: 'Insert' };

/**
 * Windows virtual key (`KeyboardEvent.keyCode` in WebView2) → the key name that Rust registers as
 * that same virtual key. Windows matches a global shortcut by virtual key, i.e. by the letter
 * printed on the key: on AZERTY the A key gives VK_A ("KeyA") although its `code` is "KeyQ".
 */
function keyName(vk: number): string | null {
  if (vk >= 0x41 && vk <= 0x5a) return `Key${String.fromCharCode(vk)}`;
  if (vk >= 0x30 && vk <= 0x39) return `Digit${vk - 0x30}`;
  if (vk >= 0x70 && vk <= 0x7b) return `F${vk - 0x6f}`;
  return OTHER_KEYS[vk] ?? null;
}

/**
 * The rule for the look-up shortcut: Ctrl or Alt (not both: Ctrl+Alt is AltGr on AZERTY), with
 * Shift or with F1–F12, so it cannot take a plain Ctrl+letter (Ctrl+C is how the app reads the
 * selection). Not Alt+F4 (closes windows in every app). No Windows key: Windows keeps most of those.
 */
function allowed(m: { ctrl: boolean; alt: boolean; shift: boolean; meta: boolean }, key: string): boolean {
  const fn = FUNCTION_KEY.test(key);
  return m.ctrl !== m.alt && !m.meta && MAIN_KEY.test(key) && (m.shift || fn) && !(m.alt && key === 'F4');
}

const join = (m: { ctrl: boolean; alt: boolean; shift: boolean }, key: string) =>
  [m.ctrl && 'Ctrl', m.alt && 'Alt', m.shift && 'Shift', key].filter(Boolean).join('+');

export type ShortcutCapture = { kind: 'waiting' } | { kind: 'invalid' } | { kind: 'shortcut'; shortcut: string };

/**
 * A key press while recording the look-up shortcut (Settings, US-22) → the shortcut, in the
 * form Rust registers ("Ctrl+Shift+KeyD": modifiers in this order, then the key name).
 */
export function shortcutFromEvent(e: KeyInfo & Pick<KeyboardEvent, 'keyCode'>): ShortcutCapture {
  if (MODIFIER_KEY.test(e.code)) return { kind: 'waiting' };
  const key = keyName(e.keyCode);
  const mods = { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, meta: e.metaKey };
  if (!key || !allowed(mods, key)) return { kind: 'invalid' };
  return { kind: 'shortcut', shortcut: join(mods, key) };
}

/** A saved shortcut that `shortcutFromEvent` could have produced. */
export function isValidShortcut(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const parts = value.split('+');
  const key = parts.pop() ?? '';
  const mods = { ctrl: parts.includes('Ctrl'), alt: parts.includes('Alt'), shift: parts.includes('Shift'), meta: false };
  return allowed(mods, key) && join(mods, key) === value;
}
