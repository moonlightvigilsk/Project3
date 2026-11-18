import { MockChecker } from '@project3/core/checker';
import { LookupCache } from '@project3/core/dictionary';
import { createMemoryStore } from '@project3/core/ports';
import { VOCABULARY_KEY, VocabularyStore } from '@project3/core/vocabulary';
import type { AppServices } from './app-context';
import { createLookup } from './lookup/service';
import { desktopFetch } from './platform/http';
import { openTauriStore, tauriChangeBus } from './platform/tauri-store';
import { loadSettings, type DesktopSettings } from './settings';

/**
 * Services of one window (main window or look-up popup, US-22): each window has its own objects
 * over the one store file, kept in step by the change bus.
 */
export async function openServices(): Promise<{ services: AppServices; settings: DesktopSettings }> {
  // The other window writes to the same file (US-22): its changes arrive through the bus.
  const local = await openTauriStore('local.json', tauriChangeBus());
  const lookup = createLookup(new LookupCache(local), desktopFetch);
  // No storage.sync on desktop: the old `dictionary` list (legacy) is always empty.
  const vocabulary = new VocabularyStore({ local, legacy: createMemoryStore() });
  // Registered before any view: the notebook drops its copy before views read it again.
  local.watch((changes) => {
    if (changes[VOCABULARY_KEY]) vocabulary.onStorageChanged(changes[VOCABULARY_KEY].newValue);
  });
  // AI is off (AGENTS.md, invariant 6): the offline rules of the core's MockChecker.
  const checker = new MockChecker();
  return { services: { local, lookup, vocabulary, checker }, settings: await loadSettings(local) };
}
