import { describe, expect, it } from 'vitest';
import { tabShortcutIndex } from '../shortcuts';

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
