import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@project3/core/ports';
import { DEFAULT_SETTINGS, SETTINGS_KEY, loadSettings, parseSettings, saveSettings } from '../settings';

describe('desktop settings', () => {
  it('uses the defaults when nothing is saved or the value is not an object', () => {
    for (const stored of [undefined, null, 'vi', 42, []]) expect(parseSettings(stored)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps known values and replaces unknown ones with the default', () => {
    expect(parseSettings({ uiLanguage: 'fr', theme: 'dark', lookupShortcut: 'Alt+F9' })).toEqual({ uiLanguage: 'fr', theme: 'dark', lookupShortcut: 'Alt+F9' });
    expect(parseSettings({ uiLanguage: 'de', theme: 'sepia', lookupShortcut: 'Ctrl+KeyC' })).toEqual(DEFAULT_SETTINGS);
    // Saved before US-22 (no shortcut): the default shortcut.
    expect(parseSettings({ uiLanguage: 'en' })).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'en' });
    expect(DEFAULT_SETTINGS.lookupShortcut).toBe('Ctrl+Shift+KeyD');
  });

  it('saves a change and reads it back', async () => {
    const store = createMemoryStore();
    expect(await saveSettings(store, { theme: 'light' })).toEqual({ ...DEFAULT_SETTINGS, theme: 'light' });
    expect(await loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, theme: 'light' });
  });

  it('keeps both changes when two are saved at the same time (language and theme clicked together)', async () => {
    const store = createMemoryStore({ [SETTINGS_KEY]: { uiLanguage: 'fr', theme: 'system' } });
    const [a, b] = await Promise.all([saveSettings(store, { uiLanguage: 'en' }), saveSettings(store, { theme: 'dark' })]);
    expect(store.data[SETTINGS_KEY]).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'en', theme: 'dark' });
    expect(a).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'en', theme: 'system' });
    expect(b).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'en', theme: 'dark' });
  });

  it('keeps fields saved by a newer version', async () => {
    const store = createMemoryStore({ [SETTINGS_KEY]: { uiLanguage: 'fr', futureOption: true } });
    await saveSettings(store, { theme: 'dark' });
    expect(store.data[SETTINGS_KEY]).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'fr', theme: 'dark', futureOption: true });
  });
});
