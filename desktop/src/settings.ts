import type { UILanguage } from '@project3/core/types';
import { readKey, type KeyValueStore } from '@project3/core/ports';
import { isValidShortcut } from './shortcuts';

/** "system" leaves the choice to Windows (prefers-color-scheme), like the extension (US-15). */
export type ThemePreference = 'system' | 'light' | 'dark';

/** Desktop settings (US-21). New fields need a default here so older saved settings still load. */
export interface DesktopSettings {
  uiLanguage: UILanguage;
  theme: ThemePreference;
  /**
   * Global look-up shortcut (US-22), physical keys: "Ctrl+Shift+KeyD". Rust reads it at start-up
   * (src-tauri/src/lib.rs) and registers it; the Settings tab changes it through Rust first.
   */
  lookupShortcut: string;
}

/** Key in the desktop store (local.json). The extension's settings live in its own storage. */
export const SETTINGS_KEY = 'settings';

/** `lookupShortcut`: the same as DEFAULT_SHORTCUT in src-tauri/src/shortcut.rs. */
export const DEFAULT_SETTINGS: DesktopSettings = { uiLanguage: 'vi', theme: 'system', lookupShortcut: 'Ctrl+Shift+KeyD' };

const LANGUAGES: readonly UILanguage[] = ['vi', 'en', 'fr'];
const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

/** Saved settings with defaults for missing or unknown values. */
export function parseSettings(stored: unknown): DesktopSettings {
  const s = (stored && typeof stored === 'object' ? stored : {}) as Partial<Record<keyof DesktopSettings, unknown>>;
  return {
    uiLanguage: LANGUAGES.includes(s.uiLanguage as UILanguage) ? (s.uiLanguage as UILanguage) : DEFAULT_SETTINGS.uiLanguage,
    theme: THEMES.includes(s.theme as ThemePreference) ? (s.theme as ThemePreference) : DEFAULT_SETTINGS.theme,
    lookupShortcut: isValidShortcut(s.lookupShortcut) ? s.lookupShortcut : DEFAULT_SETTINGS.lookupShortcut,
  };
}

export async function loadSettings(store: KeyValueStore): Promise<DesktopSettings> {
  return parseSettings(await readKey(store, SETTINGS_KEY));
}

/** Pending saves per store: each one reads the result of the previous one. */
const saving = new WeakMap<KeyValueStore, Promise<unknown>>();

/**
 * Saves a change and returns the new settings. Fields this version does not know are kept.
 * Saves run one after the other, so two changes made at once (language and theme) are both kept.
 */
export function saveSettings(store: KeyValueStore, patch: Partial<DesktopSettings>): Promise<DesktopSettings> {
  const run = (saving.get(store) ?? Promise.resolve()).then(async () => {
    const stored = await readKey(store, SETTINGS_KEY);
    const base = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
    const next = parseSettings({ ...base, ...patch });
    await store.set({ [SETTINGS_KEY]: { ...base, ...next } });
    return next;
  });
  saving.set(store, run.catch(() => undefined));
  return run;
}
