import type { Clock, HttpFetch, KeyValueStore } from '@project3/core/ports';
import { ENTRY_PREFIX, httpSyncServer, VOCABULARY_KEY, VocabularySync, type SyncResult, type VocabularyStore } from '@project3/core/vocabulary';

/** Status of the bundled backend, as `backend_status` returns it (src-tauri/src/sidecar.rs). */
export type BackendStatus =
  | { state: 'starting' }
  | { state: 'running'; url: string; bundled: boolean }
  | { state: 'portTaken'; port: number }
  | { state: 'failed'; message: string };

export interface SyncStatus {
  /** null until the first answer of `backend_status`. */
  backend: BackendStatus | null;
  last: { at: number; result: SyncResult } | null;
}

export interface DesktopSync {
  status(): SyncStatus;
  subscribe(callback: (status: SyncStatus) => void): () => void;
  /** Stops the timers and the storage watcher (window closed, React effect cleanup). */
  stop(): void;
}

export interface DesktopSyncDeps {
  local: KeyValueStore;
  notebook: VocabularyStore;
  fetch: HttpFetch;
  /** `invoke('backend_status')` in the app. */
  backendStatus: () => Promise<BackendStatus>;
  now?: Clock;
}

/** The address the bundled backend listens on (sidecar.rs `PORT`), allowed by the CSP. */
export const BACKEND_URL = 'http://127.0.0.1:8000';
const STATUS_POLL_MS = 2_000;
/** After a failure (no answer in time: a slow machine, an antivirus scan), it may still come up. */
const FAILED_POLL_MS = 5_000;
/** Changes made in the extension arrive this often. */
const PULL_INTERVAL_MS = 30_000;
/** Several changes in a row (a few saves, an import) give one sync. */
const DEBOUNCE_MS = 1_500;

/**
 * Notebook sync of the desktop app (US-25), run by the main window only (the popup's changes
 * reach it through the store's change bus). Records removed words at once; syncs with the
 * bundled backend once it answers, shortly after each change of the notebook, and every 30 s
 * to bring in the extension's changes.
 */
export function startDesktopSync(deps: DesktopSyncDeps): DesktopSync {
  const now = deps.now ?? Date.now;
  const engine = new VocabularySync({ notebook: deps.notebook, local: deps.local, server: httpSyncServer(deps.fetch, BACKEND_URL), now });
  const listeners = new Set<(status: SyncStatus) => void>();
  let status: SyncStatus = { backend: null, last: null };
  let stopped = false;
  let debounce: ReturnType<typeof setTimeout> | undefined;
  let poll: ReturnType<typeof setTimeout> | undefined;
  let pull: ReturnType<typeof setInterval> | undefined;

  const publish = (next: SyncStatus) => {
    status = next;
    for (const listener of [...listeners]) listener(status);
  };
  const running = () => status.backend?.state === 'running';

  const syncNow = async () => {
    if (stopped || !running()) return;
    const result = await engine.sync();
    if (!stopped) publish({ ...status, last: { at: now(), result } });
  };

  const unwatch = deps.local.watch((changes) => {
    engine.onStorageChanged(changes);
    const notebookChanged = Object.keys(changes).some((key) => key === VOCABULARY_KEY || key.startsWith(ENTRY_PREFIX));
    // Also a change made while a sync runs (it may come after the notebook was read). After a
    // sync that brought words in, the next one only reads: nothing differs, nothing is written.
    if (!notebookChanged || !running()) return;
    clearTimeout(debounce);
    debounce = setTimeout(() => void syncNow(), DEBOUNCE_MS);
  });

  const checkBackend = async () => {
    if (stopped) return;
    let backend: BackendStatus;
    try {
      backend = await deps.backendStatus();
    } catch (error) {
      backend = { state: 'failed', message: error instanceof Error ? error.message : String(error) };
    }
    if (stopped) return;
    const changed = JSON.stringify(backend) !== JSON.stringify(status.backend);
    if (changed) publish({ ...status, backend });
    if (backend.state === 'starting') {
      poll = setTimeout(() => void checkBackend(), STATUS_POLL_MS);
    } else if (backend.state === 'failed') {
      poll = setTimeout(() => void checkBackend(), FAILED_POLL_MS);
    } else if (backend.state === 'running') {
      await syncNow();
      if (stopped) return;
      pull = setInterval(() => void syncNow(), PULL_INTERVAL_MS);
    }
  };
  void checkBackend();

  return {
    status: () => status,
    subscribe(callback) {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    stop() {
      stopped = true;
      unwatch();
      clearTimeout(debounce);
      clearTimeout(poll);
      clearInterval(pull);
      listeners.clear();
    },
  };
}
