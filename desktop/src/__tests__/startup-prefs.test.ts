import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../settings';
import { STARTUP_PREFS_KEY, readStartupPrefs, rememberStartupPrefs } from '../startup-prefs';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('start-up language and theme', () => {
  it('remembers the last settings and reads them back', () => {
    const storage = memoryStorage();
    rememberStartupPrefs(storage, { ...DEFAULT_SETTINGS, uiLanguage: 'fr', theme: 'dark' });
    expect(readStartupPrefs(storage)).toEqual({ ...DEFAULT_SETTINGS, uiLanguage: 'fr', theme: 'dark' });
  });

  it('falls back to the defaults when missing, broken or unavailable', () => {
    expect(readStartupPrefs(memoryStorage())).toEqual(DEFAULT_SETTINGS);
    expect(readStartupPrefs(memoryStorage({ [STARTUP_PREFS_KEY]: '{not json' }))).toEqual(DEFAULT_SETTINGS);
    expect(readStartupPrefs(memoryStorage({ [STARTUP_PREFS_KEY]: '{"uiLanguage":"de"}' }))).toEqual(DEFAULT_SETTINGS);
    expect(readStartupPrefs(null)).toEqual(DEFAULT_SETTINGS);
    const throwing = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
    };
    expect(readStartupPrefs(throwing)).toEqual(DEFAULT_SETTINGS);
    expect(() => rememberStartupPrefs(throwing, DEFAULT_SETTINGS)).not.toThrow();
  });
});
