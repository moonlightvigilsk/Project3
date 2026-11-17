import { DEFAULT_SETTINGS, parseSettings, type DesktopSettings } from './settings';

/**
 * Copy of the language and theme in the WebView's localStorage, read before local.json is
 * open, so the start-up screen ("Loading…", or the error) is in the chosen language and does
 * not flash light in dark mode (the extension does the same for its theme, page-theme.ts).
 * local.json stays the source of truth; this copy is only a hint and may be missing.
 */
export const STARTUP_PREFS_KEY = 'tc-desktop-prefs';

type PrefsStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** The WebView's localStorage, or null when it cannot be used. */
export function browserPrefsStorage(): PrefsStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readStartupPrefs(storage: PrefsStorage | null): DesktopSettings {
  try {
    const raw = storage?.getItem(STARTUP_PREFS_KEY);
    return raw ? parseSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function rememberStartupPrefs(storage: PrefsStorage | null, settings: DesktopSettings): void {
  try {
    storage?.setItem(STARTUP_PREFS_KEY, JSON.stringify({ uiLanguage: settings.uiLanguage, theme: settings.theme }));
  } catch {
    // Not available (private mode, quota): the start-up screen falls back to the defaults.
  }
}
