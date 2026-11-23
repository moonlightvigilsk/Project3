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

/** A key press while recording: `code` is the key's position, `keyCode` the Windows virtual key (what WebView2 reports). */
const press = (code: string, keyCode: number, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>>) => ({
  ...key(code, mods),
  keyCode,
});

describe('recording the look-up shortcut (US-22)', () => {
  it('builds the shortcut from the virtual key, modifiers in a fixed order', () => {
    expect(shortcutFromEvent(press('KeyD', 0x44, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+KeyD' });
    expect(shortcutFromEvent(press('KeyL', 0x4c, { altKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Alt+Shift+KeyL' });
    expect(shortcutFromEvent(press('F9', 0x78, { altKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Alt+F9' });
    expect(shortcutFromEvent(press('Digit5', 0x35, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+Digit5' });
    expect(shortcutFromEvent(press('Space', 0x20, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+Space' });
  });

  it('takes the letter printed on the key, as Windows registers it (AZERTY: A is where QWERTY has Q)', () => {
    // Rust registers KeyA as VK_A, the key labelled A in the current layout.
    expect(shortcutFromEvent(press('KeyQ', 0x41, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+KeyA' });
    expect(shortcutFromEvent(press('KeyW', 0x5a, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+KeyZ' });
    // The top row gives the digit keys on AZERTY too (VK_1…), even though "&", "é"… are typed.
    expect(shortcutFromEvent(press('Digit2', 0x32, { ctrlKey: true, shiftKey: true }))).toEqual({ kind: 'shortcut', shortcut: 'Ctrl+Shift+Digit2' });
  });

  it('waits while only modifiers are down', () => {
    for (const [code, vk] of [['ControlLeft', 0x11], ['ShiftRight', 0x10], ['AltLeft', 0x12]] as const) {
      expect(shortcutFromEvent(press(code, vk, { ctrlKey: true }))).toEqual({ kind: 'waiting' });
    }
  });

  it('refuses shortcuts that would break typing or other apps', () => {
    const refused = [
      press('KeyC', 0x43, { ctrlKey: true }), // Ctrl+C: copying everywhere (and the app's own Ctrl+C)
      press('KeyD', 0x44, { shiftKey: true }), // Shift+D: a capital letter
      press('KeyD', 0x44, {}),
      press('KeyE', 0x45, { ctrlKey: true, altKey: true }), // Ctrl+Alt = AltGr on AZERTY (€)
      press('KeyD', 0x44, { ctrlKey: true, shiftKey: true, metaKey: true }), // Windows key: reserved by Windows
      press('Enter', 0x0d, { ctrlKey: true, shiftKey: true }),
      press('F4', 0x73, { altKey: true }), // Alt+F4: closes the window, in every app
      press('F4', 0x73, { altKey: true, shiftKey: true }),
      press('Semicolon', 0xba, { ctrlKey: true, shiftKey: true }), // punctuation keys differ between layouts
      press('KeyQ', 0, { ctrlKey: true, shiftKey: true }), // no virtual key
    ];
    for (const e of refused) expect(shortcutFromEvent(e), JSON.stringify(e)).toEqual({ kind: 'invalid' });
  });

  it('checks saved shortcuts the same way', () => {
    for (const s of ['Ctrl+Shift+KeyD', 'Alt+F9', 'Alt+Shift+KeyL', 'Ctrl+F4', 'Ctrl+Shift+Digit5', 'Ctrl+Shift+PageUp']) expect(isValidShortcut(s), s).toBe(true);
    for (const s of ['Ctrl+KeyC', 'Shift+Ctrl+KeyD', 'Ctrl+Ctrl+KeyD', 'Ctrl+Alt+KeyD', 'KeyD', 'Alt+F4', 'Alt+Shift+F4', 'Ctrl+Shift+Semicolon', 'Ctrl+Shift+Keyd', 'Ctrl+Shift+F13', '', 42, null]) {
      expect(isValidShortcut(s), String(s)).toBe(false);
    }
  });
});
