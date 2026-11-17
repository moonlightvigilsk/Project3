import { createContext, useContext } from 'react';
import type { KeyValueStore } from '@project3/core/ports';
import type { Strings } from './i18n';
import type { Lookup } from './lookup/service';
import type { DesktopSettings } from './settings';

/** What the tabs share: storage, the logic objects built on it, settings and strings. */
export interface AppServices {
  /** local.json in the app data folder (the "local" area: settings, vocabulary, caches). */
  local: KeyValueStore;
  /** Wiktionary lookup through the cache in `local`. */
  lookup: Lookup;
}

export interface AppState {
  services: AppServices;
  settings: DesktopSettings;
  t: Strings;
  updateSettings(patch: Partial<DesktopSettings>): Promise<void>;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('useApp() outside <AppContext.Provider>');
  return state;
}
