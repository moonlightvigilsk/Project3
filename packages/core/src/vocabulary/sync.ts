import type { VocabEntry } from '../types';
import { readKey, type Clock, type HttpFetch, type KeyValueStore, type StorageChanges } from '../ports';
import { ENTRY_PREFIX, sanitizeEntry } from './model';
import type { VocabularyStore } from './store';

/**
 * Notebook sync between the extension and the desktop app (US-25), through the backend bundled
 * with the desktop app (`/api/vocabulary/sync`, backend/app/api/routes/vocabulary_sync.py).
 *
 * The server keeps one merged state and a revision. A client reads it, merges it with its own
 * notebook (one word per id, the newer `updatedAt` wins), applies what is new to its notebook,
 * and writes the merged state back if it differs, based on the revision it read; a 409 means
 * the other client wrote meanwhile: read again and merge again.
 *
 * A removed word is kept as a tombstone (id → time of removal) in `VOCAB_SYNC_KEY`, so the
 * removal reaches the other app instead of the word coming back from it. The notebook itself
 * (`vocabulary`, `vocab:<id>`) is unchanged by sync apart from the words it adds or removes.
 */

/** Storage key (local) of the tombstones: `{ deleted: { [id]: epoch ms } }`. */
export const VOCAB_SYNC_KEY = 'vocabSync';
/** Tombstones older than this are forgotten: an app not synced for a year may bring a word back. */
export const TOMBSTONE_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 10_000;

/** A notebook as sync sees it: the words, and the words removed (id → when). */
export interface SyncedState {
  entries: Record<string, VocabEntry>;
  deleted: Record<string, number>;
}

/** What the server returns (entries are untrusted until sanitized). */
export interface RemoteState {
  rev: number;
  entries: VocabEntry[];
  deleted: Record<string, number>;
}

/** The backend's sync endpoint (`httpSyncServer`), or a fake in tests. */
export interface VocabSyncServer {
  read(): Promise<RemoteState>;
  /** 'conflict' when `baseRev` is no longer the server's revision. */
  write(baseRev: number, state: SyncedState): Promise<'ok' | 'conflict'>;
}

export type SyncResult =
  | { status: 'synced'; received: number; sent: boolean }
  /** The backend cannot be reached: the desktop app is not running. */
  | { status: 'offline' }
  | { status: 'error'; message: string };

/** An HTTP answer the client cannot use (not a network failure). */
export class SyncHttpError extends Error {}

/**
 * Merges two notebooks. For each word: the newer version; a removal wins over every version
 * not newer than it (same time: removed). Tombstones older than TOMBSTONE_TTL_MS are dropped.
 */
export function mergeStates(a: SyncedState, b: SyncedState, now: number): SyncedState {
  const merged: SyncedState = { entries: {}, deleted: {} };
  const ids = new Set([...Object.keys(a.entries), ...Object.keys(b.entries), ...Object.keys(a.deleted), ...Object.keys(b.deleted)]);
  for (const id of ids) {
    const ea = a.entries[id];
    const eb = b.entries[id];
    const entry = ea && eb ? (eb.updatedAt > ea.updatedAt ? eb : ea) : (ea ?? eb);
    const removals = [a.deleted[id], b.deleted[id]].filter((t): t is number => typeof t === 'number');
    const removedAt = removals.length > 0 ? Math.max(...removals) : undefined;
    if (entry && (removedAt === undefined || entry.updatedAt > removedAt)) merged.entries[id] = entry;
    else if (removedAt !== undefined && now - removedAt <= TOMBSTONE_TTL_MS) merged.deleted[id] = removedAt;
  }
  return merged;
}

function parseDeleted(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (value && typeof value === 'object') {
    for (const [id, at] of Object.entries(value)) if (typeof at === 'number' && Number.isFinite(at)) out[id] = at;
  }
  return out;
}

/** Remote entries as a notebook: malformed ones and ones with no flag left are dropped. */
function sanitizeRemote(remote: RemoteState): SyncedState {
  const entries: Record<string, VocabEntry> = {};
  for (const raw of Array.isArray(remote.entries) ? remote.entries : []) {
    const entry = sanitizeEntry(raw);
    if (entry && (entry.saved || entry.ignoreSpelling)) entries[entry.id] = entry;
  }
  return { entries, deleted: parseDeleted(remote.deleted) };
}

/** Same words at the same versions, same removals: nothing to write. */
function sameState(a: SyncedState, b: SyncedState): boolean {
  const sameKeys = <T>(x: Record<string, T>, y: Record<string, T>, eq: (p: T, q: T) => boolean) =>
    Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((k) => k in y && eq(x[k], y[k]));
  return sameKeys(a.entries, b.entries, (p, q) => p.updatedAt === q.updatedAt) && sameKeys(a.deleted, b.deleted, (p, q) => p === q);
}

/** The sync endpoint of the backend at `baseUrl` ("http://127.0.0.1:8000"). */
export function httpSyncServer(fetch: HttpFetch, baseUrl: string): VocabSyncServer {
  const url = `${baseUrl.replace(/\/+$/, '')}/api/vocabulary/sync`;
  const headers = { 'Content-Type': 'application/json' };
  return {
    async read() {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new SyncHttpError(`GET ${url}: HTTP ${res.status}`);
      const body = (await res.json()) as Partial<RemoteState> | null;
      if (!body || typeof body.rev !== 'number' || !Array.isArray(body.entries)) throw new SyncHttpError(`GET ${url}: unexpected reply`);
      return { rev: body.rev, entries: body.entries, deleted: parseDeleted(body.deleted) };
    },
    async write(baseRev, state) {
      const body = JSON.stringify({ base_rev: baseRev, entries: Object.values(state.entries), deleted: state.deleted });
      const res = await fetch(url, { method: 'PUT', headers, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status === 409) return 'conflict';
      if (!res.ok) throw new SyncHttpError(`PUT ${url}: HTTP ${res.status}`);
      return 'ok';
    },
  };
}

export interface VocabularySyncOptions {
  notebook: VocabularyStore;
  /** Where the notebook lives (storage.local, local.json): the tombstones go there too. */
  local: KeyValueStore;
  server: VocabSyncServer;
  now?: Clock;
}

/**
 * Syncs one app's notebook. Create one per app (the extension's background, the desktop app's
 * main window), and pass it every change of `local` (`onStorageChanged`) so that it sees
 * removed words, whoever removed them.
 */
export class VocabularySync {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly now: Clock;

  constructor(private readonly options: VocabularySyncOptions) {
    this.now = options.now ?? Date.now;
  }

  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async readDeleted(): Promise<Record<string, number>> {
    const stored = await readKey(this.options.local, VOCAB_SYNC_KEY);
    return parseDeleted((stored as { deleted?: unknown } | undefined)?.deleted);
  }

  private writeDeleted(deleted: Record<string, number>): Promise<void> {
    return this.options.local.set({ [VOCAB_SYNC_KEY]: { deleted } });
  }

  /**
   * Records the words whose `vocab:<id>` record went away. A removal that sync itself made is
   * already recorded with the other app's time (and not newer than the removed version).
   */
  onStorageChanged(changes: StorageChanges): void {
    const removed: Array<{ id: string; updatedAt: number }> = [];
    for (const [key, change] of Object.entries(changes)) {
      if (!key.startsWith(ENTRY_PREFIX) || change.newValue !== undefined || change.oldValue === undefined) continue;
      const old = change.oldValue as Partial<VocabEntry> | null;
      removed.push({ id: key.slice(ENTRY_PREFIX.length), updatedAt: typeof old?.updatedAt === 'number' ? old.updatedAt : 0 });
    }
    if (removed.length === 0) return;
    // The time of the removal, not the time the queue gets to it: a sync may be running, and a
    // word saved again meanwhile must stay newer than its removal.
    const at = this.now();
    void this.serialize(async () => {
      const deleted = await this.readDeleted();
      let changed = false;
      // Old removals go here too, not only in a sync: they are kept one year (PRIVACY.md) even
      // while the sync option is off.
      for (const [id, t] of Object.entries(deleted)) {
        if (at - t <= TOMBSTONE_TTL_MS) continue;
        delete deleted[id];
        changed = true;
      }
      for (const { id, updatedAt } of removed) {
        if (deleted[id] !== undefined && deleted[id] >= updatedAt) continue;
        deleted[id] = Math.max(at, updatedAt);
        changed = true;
      }
      if (changed) await this.writeDeleted(deleted);
    });
  }

  /** One sync with the backend. Never throws: the result says what happened. */
  sync(): Promise<SyncResult> {
    return this.serialize(async () => {
      try {
        return await this.run();
      } catch (error) {
        if (error instanceof SyncHttpError) return { status: 'error', message: error.message };
        // fetch failed (connection refused, timeout): nothing listens on the port.
        return { status: 'offline' };
      }
    });
  }

  private async run(): Promise<SyncResult> {
    const { notebook, server } = this.options;
    let received = 0;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const remoteRaw = await server.read();
      const remote = sanitizeRemote(remoteRaw);
      const local: SyncedState = { entries: (await notebook.snapshot()).entries, deleted: await this.readDeleted() };
      const now = this.now();
      const merged = mergeStates(local, remote, now);

      // Tombstones first: the removals below must not be recorded again as local ones.
      if (!sameKeysAndTimes(merged.deleted, local.deleted)) await this.writeDeleted(merged.deleted);
      const incoming = Object.values(merged.entries).filter((e) => (local.entries[e.id]?.updatedAt ?? -Infinity) < e.updatedAt);
      const removals = Object.fromEntries(Object.keys(local.entries).filter((id) => !merged.entries[id]).map((id) => [id, merged.deleted[id] ?? now]));
      if (incoming.length > 0 || Object.keys(removals).length > 0) {
        received += (await notebook.applyRemote(incoming, removals)).length;
      }

      if (sameState(merged, remote)) return { status: 'synced', received, sent: false };
      if ((await server.write(remoteRaw.rev, merged)) === 'ok') return { status: 'synced', received, sent: true };
    }
    return { status: 'error', message: 'conflict' };
  }
}

function sameKeysAndTimes(a: Record<string, number>, b: Record<string, number>): boolean {
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => a[k] === b[k]);
}
