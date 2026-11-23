import { createContext, useContext } from 'react';
import type { GrammarChecker } from '@project3/core/checker';
import type { KeyValueStore } from '@project3/core/ports';
import type { VocabularyStore } from '@project3/core/vocabulary';
import type { Strings } from './i18n';
import type { Lookup } from './lookup/service';
import type { DesktopSettings } from './settings';
import type { DesktopSync } from './sync/desktop-sync';

/** What the tabs share: storage, the logic objects built on it, settings and strings. */
export interface AppServices {
  /** local.json in the app data folder (the "local" area: settings, vocabulary, caches). */
  local: KeyValueStore;
  /** Wiktionary lookup through the cache in `local`. */
  lookup: Lookup;
  /** The notebook's only writer in the app (one window), over `local`. */
  vocabulary: VocabularyStore;
  /** Grammar checker of the Check text tab (offline MockChecker while AI is off). */
  checker: GrammarChecker;
  /** Notebook sync with the bundled backend (US-25): main window only, not the popup. */
  sync?: DesktopSync;
}

export interface AppState {
  services: AppServices;
  settings: DesktopSettings;
  t: Strings;
  updateSettings(patch: Partial<DesktopSettings>): Promise<void>;
}

export const AppContext = createContext<AppState | null>(null);

/** Actions of the main window that a tab can ask for. */
export interface ShellActions {
  /** Shows the Look up tab with this word looked up. */
  lookUp(word: string): void;
}

export const ShellContext = createContext<ShellActions>({ lookUp: () => undefined });

export function useShell(): ShellActions {
  return useContext(ShellContext);
}

export function useApp(): AppState {
  const state = useContext(AppContext);
  if (!state) throw new Error('useApp() outside <AppContext.Provider>');
  return state;
}
