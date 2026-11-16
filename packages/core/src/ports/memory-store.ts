import type { KeyValueStore, StorageChanges } from './key-value-store';

export interface MemoryStore extends KeyValueStore {
  /**
   * The stored values, live. Tests read it to check what was written, and change it to
   * simulate data changed from outside without a notification (e.g. "clear data").
   */
  readonly data: Record<string, unknown>;
}

/** Copy as JSON, like `chrome.storage` does: no shared references, `undefined` dropped. */
function copy(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/**
 * In-memory `KeyValueStore` for tests. Listeners are called synchronously, after the
 * write and before `set` / `remove` resolve. `remove` reports only keys that existed.
 */
export function createMemoryStore(initial: Record<string, unknown> = {}): MemoryStore {
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(initial)) {
    if (value !== undefined) data[key] = copy(value);
  }
  const listeners = new Set<(changes: StorageChanges) => void>();
  const notify = (changes: StorageChanges) => {
    if (Object.keys(changes).length === 0) return;
    for (const listener of [...listeners]) listener(changes);
  };

  return {
    data,
    async get(keys) {
      const out: Record<string, unknown> = {};
      for (const key of keys) {
        if (Object.prototype.hasOwnProperty.call(data, key)) out[key] = copy(data[key]);
      }
      return out;
    },
    async set(items) {
      const changes: StorageChanges = {};
      for (const [key, value] of Object.entries(items)) {
        if (value === undefined) continue;
        const oldValue = data[key];
        data[key] = copy(value);
        changes[key] = oldValue === undefined ? { newValue: copy(value) } : { oldValue: copy(oldValue), newValue: copy(value) };
      }
      notify(changes);
    },
    async remove(keys) {
      const changes: StorageChanges = {};
      for (const key of keys) {
        if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
        changes[key] = { oldValue: data[key] };
        delete data[key];
      }
      notify(changes);
    },
    watch(callback) {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    },
  };
}
