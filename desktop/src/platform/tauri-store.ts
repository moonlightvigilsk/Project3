import { getStore, type Store } from '@tauri-apps/plugin-store';
import type { KeyValueStore, StorageChanges } from '@project3/core/ports';

/** The part of the plugin-store `Store` the adapter uses (tests pass a fake). */
export type StoreLike = Pick<Store, 'get' | 'set' | 'delete' | 'save'>;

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
 * So the adapter notifies its own watchers after each operation, once, with every key.
 * Changes made by another window are not reported yet: US-21 has one window (US-22 adds the
 * popup and will need the plugin's change events).
 *
 * Operations run one at a time, in call order, so `oldValue` is right under concurrent writes.
 */
export function tauriKeyValueStore(store: StoreLike): KeyValueStore {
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
        notify(changes);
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
        notify(changes);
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
export async function openTauriStore(path: string): Promise<KeyValueStore> {
  const store = await getStore(path);
  if (!store) throw new Error(`Store "${path}" is not opened by the app (src-tauri/src/lib.rs)`);
  return tauriKeyValueStore(store);
}
