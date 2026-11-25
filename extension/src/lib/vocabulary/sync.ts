import type { Clock, HttpFetch, KeyValueStore, StorageChanges } from '@project3/core/ports';
import { backendUrlOrDefault } from '@project3/core/grammar';
import {
  ENTRY_PREFIX,
  httpSyncServer,
  VOCABULARY_KEY,
  VocabularySync,
  type SyncResult,
  type VocabSyncServer,
  type VocabularyStore,
} from '@project3/core/vocabulary';
import type { Settings } from '@/types';

/**
 * Pages -> background: sync the notebook with the desktop app now (options "Sync now", popup
 * opened). Reply `{ success: true, result: ExtensionSyncResult, last }`.
 */
export const VOCAB_SYNC_NOW = 'VOCAB_SYNC_NOW';

/** Alarm of the regular sync while the option is on (the `alarms` permission is already used by US-10). */
export const SYNC_ALARM = 'tc-vocab-sync';
export const SYNC_PERIOD_MINUTES = 1;

export type ExtensionSyncResult = SyncResult | { status: 'disabled' };
export interface LastSync {
  at: number;
  result: SyncResult;
}

export interface ExtensionSyncDeps {
  /** storage.local: the notebook, and the tombstones of removed words (`vocabSync`). */
  local: KeyValueStore;
  notebook: VocabularyStore;
  fetch: HttpFetch;
  settings: () => Promise<Pick<Settings, 'desktopSync' | 'backendUrl'>>;
  now?: Clock;
}

const DEBOUNCE_MS = 1_500;

/**
 * Notebook sync with the desktop app (US-25), run by the background (the notebook's only
 * writer). The desktop app's bundled backend listens on the extension's backend address
 * (default http://127.0.0.1:8000). Removed words are recorded even while the option is off,
 * so turning it on later does not bring them back from the desktop app.
 */
export function createExtensionSync(deps: ExtensionSyncDeps) {
  const now = deps.now ?? Date.now;
  // The address is read at each request: changing it in the options applies at once.
  const server: VocabSyncServer = {
    read: async () => httpSyncServer(deps.fetch, backendUrlOrDefault((await deps.settings()).backendUrl)).read(),
    write: async (rev, state) => httpSyncServer(deps.fetch, backendUrlOrDefault((await deps.settings()).backendUrl)).write(rev, state),
  };
  const engine = new VocabularySync({ notebook: deps.notebook, local: deps.local, server, now });
  let last: LastSync | null = null;
  let debounce: ReturnType<typeof setTimeout> | undefined;

  async function syncNow(): Promise<ExtensionSyncResult> {
    if (!(await deps.settings()).desktopSync) return { status: 'disabled' };
    const result = await engine.sync();
    last = { at: now(), result };
    return result;
  }

  return {
    syncNow,
    last: () => last,
    /** Every change of storage.local. */
    onStorageChanged(changes: StorageChanges) {
      engine.onStorageChanged(changes);
      const notebookChanged = Object.keys(changes).some((key) => key === VOCABULARY_KEY || key.startsWith(ENTRY_PREFIX));
      // Every change asks for a sync, also one made while a sync runs (it may come after the
      // notebook was read). After a sync that brought words in, that next sync only reads: the
      // notebook then matches the backend and nothing is written, so it does not go on.
      if (!notebookChanged) return;
      clearTimeout(debounce);
      debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS);
    },
  };
}
