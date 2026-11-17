/**
 * Asynchronous key-value storage, the only way core reaches persistent data.
 * Adapters: `browser.storage.{local,sync,session}` in the extension
 * (extension/src/lib/platform/browser-store.ts), the Tauri plugin-store in the desktop app
 * (desktop/src/platform/tauri-store.ts, US-21), `createMemoryStore()` in tests. Every adapter
 * runs `keyValueStoreContract` (src/testing/) in its tests.
 *
 * The contract follows `chrome.storage`, which the extension data was written with:
 * - values are JSON data (no functions, Dates, Maps; `undefined` is dropped);
 * - `set` writes all its items in one operation and one change notification, so a reader
 *   watching one key (e.g. the vocabulary meta record) sees the other keys already written;
 * - another context (tab, window, process) may change the data at any time: `watch` reports it.
 */

/** One changed key: `newValue` is absent when the key was removed. */
export interface StorageChange {
  oldValue?: unknown;
  newValue?: unknown;
}

export type StorageChanges = Record<string, StorageChange>;

export interface KeyValueStore {
  /** Values of the given keys; keys without a value are absent from the result. */
  get(keys: readonly string[]): Promise<Record<string, unknown>>;
  /** Writes every item in one operation (one change notification). */
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: readonly string[]): Promise<void>;
  /** Calls back after each change, whoever made it. Returns the function that stops watching. */
  watch(callback: (changes: StorageChanges) => void): () => void;
}

/** Value of one key, `undefined` when it has none. */
export async function readKey(store: KeyValueStore, key: string): Promise<unknown> {
  return (await store.get([key]))[key];
}
