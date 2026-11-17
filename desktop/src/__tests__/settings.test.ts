import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@project3/core/ports';
import { DEFAULT_SETTINGS, SETTINGS_KEY, loadSettings, parseSettings, saveSettings } from '../settings';

describe('desktop settings', () => {
  it('uses the defaults when nothing is saved or the value is not an object', () => {
    for (const stored of [undefined, null, 'vi', 42, []]) expect(parseSettings(stored)).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps known values and replaces unknown ones with the default', () => {
    expect(parseSettings({ uiLanguage: 'fr', theme: 'dark' })).toEqual({ uiLanguage: 'fr', theme: 'dark' });
    expect(parseSettings({ uiLanguage: 'de', theme: 'sepia' })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ uiLanguage: 'en' })).toEqual({ uiLanguage: 'en', theme: 'system' });
  });

  it('saves a change and reads it back', async () => {
    const store = createMemoryStore();
    expect(await saveSettings(store, { theme: 'light' })).toEqual({ uiLanguage: 'vi', theme: 'light' });
    expect(await loadSettings(store)).toEqual({ uiLanguage: 'vi', theme: 'light' });
  });

  it('keeps both changes when two are saved at the same time (language and theme clicked together)', async () => {
    const store = createMemoryStore({ [SETTINGS_KEY]: { uiLanguage: 'fr', theme: 'system' } });
    const [a, b] = await Promise.all([saveSettings(store, { uiLanguage: 'en' }), saveSettings(store, { theme: 'dark' })]);
    expect(store.data[SETTINGS_KEY]).toEqual({ uiLanguage: 'en', theme: 'dark' });
    expect(a).toEqual({ uiLanguage: 'en', theme: 'system' });
    expect(b).toEqual({ uiLanguage: 'en', theme: 'dark' });
  });

  it('keeps fields saved by a newer version', async () => {
    const store = createMemoryStore({ [SETTINGS_KEY]: { uiLanguage: 'fr', futureOption: true } });
    await saveSettings(store, { theme: 'dark' });
    expect(store.data[SETTINGS_KEY]).toEqual({ uiLanguage: 'fr', theme: 'dark', futureOption: true });
  });
});
