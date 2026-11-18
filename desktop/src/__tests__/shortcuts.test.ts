import { describe, expect, it } from 'vitest';
import { formatShortcut, isValidShortcut, shortcutFromEvent, tabShortcutIndex } from '../shortcuts';

const key = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = { ctrlKey: true }) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('Ctrl+1…4 tab shortcuts', () => {
  it('uses the physical key, so AZERTY (key "&", "é"…) works like QWERTY', () => {
    expect(tabShortcutIndex(key('Digit1'), 4)).toBe(0);
    expect(tabShortcutIndex(key('Digit4'), 4)).toBe(3);
    expect(tabShortcutIndex(key('Numpad2'), 4)).toBe(1);
  });

  it('ignores other keys, other modifiers and numbers past the last tab', () => {
    expect(tabShortcutIndex(key('Digit5'), 4)).toBeNull();
    expect(tabShortcutIndex(key('KeyA'), 4)).toBeNull();
    expect(tabShortcutIndex(key('Digit1', {}), 4)).toBeNull();
    expect(tabShortcutIndex(key('Digit1', { ctrlKey: true, shiftKey: true }), 4)).toBeNull();
    expect(tabShortcutIndex(key('Digit1', { ctrlKey: true, altKey: true }), 4)).toBeNull();
  });
});

describe('formatShortcut', () => {
  it('shows key codes as the letters and digits printed on the keys', () => {
    expect(formatShortcut('Ctrl+Shift+KeyD')).toBe('Ctrl+Shift+D');
    expect(formatShortcut('Ctrl+Alt+Digit5')).toBe('Ctrl+Alt+5');
    expect(formatShortcut('Ctrl+Shift+Space')).toBe('Ctrl+Shift+Space');
    expect(formatShortcut('Alt+F9')).toBe('Alt+F9');
  });
});

describe('recording the look-up shortcut (US-22)', () => {
  it('builds the shortcut from the physical key, modifiers in a fixed order', () => {
    expect(shortcutFromEvent(key('KeyD', { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+KeyD' });
    expect(shortcutFromEvent(key('KeyL', { altKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Alt+Shift+KeyL' });
    expect(shortcutFromEvent(key('F9', { altKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Alt+F9' });
    expect(shortcutFromEvent(key('Digit5', { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+Digit5' });
  });

  it('waits while only modifiers are down', () => {
    for (const code of ['ControlLeft', 'ShiftRight', 'AltLeft']) expect(shortcutFromEvent(key(code, { ctrlKey: true }))).toEqual({ kind: 'waiting' });
  });

  it('refuses shortcuts that would break typing or other apps', () => {
    const refused = [
      key('KeyC', { ctrlKey: true }), // Ctrl+C: copying everywhere (and the app's own Ctrl+C)
      key('KeyD', { shiftKey: true }), // Shift+D: a capital letter
      key('KeyD', {}),
      key('KeyE', { ctrlKey: true, altKey: true }), // Ctrl+Alt = AltGr on AZERTY (€)
      key('KeyD', { ctrlKey: true, shiftKey: true, metaKey: true }), // Windows key: reserved by Windows
      key('Enter', { ctrlKey: true, shiftKey: true }),
    ];
    for (const e of refused) expect(shortcutFromEvent(e), JSON.stringify(e)).toEqual({ kind: 'invalid' });
  });

  it('checks saved shortcuts the same way', () => {
    expect(isValidShortcut('Ctrl+Shift+KeyD')).toBe(true);
    expect(isValidShortcut('Alt+F9')).toBe(true);
    for (const s of ['Ctrl+KeyC', 'Shift+Ctrl+KeyD', 'Ctrl+Ctrl+KeyD', 'Ctrl+Alt+KeyD', 'KeyD', '', 42, null]) expect(isValidShortcut(s), String(s)).toBe(false);
  });
});
