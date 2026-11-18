import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { getStore, type Store } from '@tauri-apps/plugin-store';
import type { KeyValueStore, StorageChanges } from '@project3/core/ports';

/** The part of the plugin-store `Store` the adapter uses (tests pass a fake). */
export type StoreLike = Pick<Store, 'get' | 'set' | 'delete' | 'save'>;

/**
 * Carries each write to the other windows of the app (US-22: main window and popup share the
 * store file, which the plugin keeps in memory on the Rust side).
 */
export interface ChangeBus {
  /** After a successful write: every key it changed, sent once. */
  publish(changes: StorageChanges): void;
  /** Writes made by another window. Returns the function that stops listening. */
  subscribe(callback: (changes: StorageChanges) => void): () => void;
}

/** Tauri event that carries the changes; `source` is the label of the writing window. */
export const STORE_CHANGED_EVENT = 'tc:store-changed';

/** `ChangeBus` over Tauri events (`core:event` permissions of core:default). */
export function tauriChangeBus(): ChangeBus {
  const self = getCurrentWebviewWindow().label;
  return {
    publish(changes) {
      void emit(STORE_CHANGED_EVENT, { source: self, changes });
    },
    subscribe(callback) {
      const stop = listen<{ source: string; changes: StorageChanges }>(STORE_CHANGED_EVENT, (event) => {
        if (event.payload.source !== self) callback(event.payload.changes);
      });
      return () => void stop.then((unlisten) => unlisten());
    },
  };
}

/** Copy as JSON, like chrome.storage and the IPC do: listeners never share the caller's objects. */
function copy(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value));
}

/**
 * `KeyValueStore` (core port) over a Tauri plugin-store file (US-21).
 *
 * The plugin keeps the data in memory on the Rust side and writes the JSON file on `save()`.
 * The plugin reports changes one key at a time, but core needs one notification per `set`
 * (packages/core/README.md: `VocabularyStore` reads the meta record and the entries together).
 * So the adapter notifies its own watchers after each operation, once, with every key, and
 * sends the same changes to the other windows through `bus`, whose adapters notify their
 * watchers the same way (US-22). The data is already in the shared store when they hear of it.
 *
 * Operations run one at a time, in call order, so `oldValue` is right under concurrent writes.
 */
export function tauriKeyValueStore(store: StoreLike, bus?: ChangeBus): KeyValueStore {
  const listeners = new Set<(changes: StorageChanges) => void>();
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(op: () => Promise<T>): Promise<T> => {
    const run = queue.then(op);
    queue = run.catch(() => undefined);
    return run;
  };
  const notify = (changes: StorageChanges) => {
    if (Object.keys(changes).length === 0) return;
    for (const listener of [...listeners]) listener(changes);
  };
  // Own writes: here and in the other windows. Their writes: here, in turn with our operations.
  const changed = (changes: StorageChanges) => {
    if (Object.keys(changes).length === 0) return;
    notify(changes);
    bus?.publish(changes);
  };
  bus?.subscribe((changes) => void serial(async () => notify(changes)));
  const read = (keys: readonly string[]) => Promise.all(keys.map((key) => store.get<unknown>(key)));

  return {
    get: (keys) =>
      serial(async () => {
        const values = await read(keys);
        const out: Record<string, unknown> = {};
        keys.forEach((key, i) => {
          if (values[i] !== undefined) out[key] = values[i];
        });
        return out;
      }),
    set: (items) =>
      serial(async () => {
        const entries = Object.entries(items).filter(([, value]) => value !== undefined);
        if (entries.length === 0) return;
        const old = await read(entries.map(([key]) => key));
        await Promise.all(entries.map(([key, value]) => store.set(key, value)));
        await store.save();
        const changes: StorageChanges = {};
        entries.forEach(([key, value], i) => {
          changes[key] = old[i] === undefined ? { newValue: copy(value) } : { oldValue: old[i], newValue: copy(value) };
        });
        changed(changes);
      }),
    remove: (keys) =>
      serial(async () => {
        const old = await read(keys);
        const existing = keys.filter((_, i) => old[i] !== undefined);
        if (existing.length === 0) return;
        await Promise.all(existing.map((key) => store.delete(key)));
        await store.save();
        const changes: StorageChanges = {};
        keys.forEach((key, i) => {
          if (old[i] !== undefined) changes[key] = { oldValue: old[i] };
        });
        changed(changes);
      }),
    watch(callback) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
  };
}

/**
 * Gets a store file that Rust opened at start-up (LOCAL_STORE in src-tauri/src/lib.rs), in the
 * app data folder (%APPDATA%\com.textchecker.desktop\ on Windows). The window cannot open
 * other files: it has no `store:allow-load` permission. The file is written on the first change.
 */
export async function openTauriStore(path: string, bus?: ChangeBus): Promise<KeyValueStore> {
  const store = await getStore(path);
  if (!store) throw new Error(`Store "${path}" is not opened by the app (src-tauri/src/lib.rs)`);
  return tauriKeyValueStore(store, bus);
}
