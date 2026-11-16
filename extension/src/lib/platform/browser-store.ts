import type { KeyValueStore, StorageChanges } from '@project3/core/ports';

/**
 * `KeyValueStore` (core port) over one `browser.storage` area (US-20).
 * `session` is missing on some browsers (old Firefox): `browserStore('session')` is then null.
 */
export type StorageAreaName = 'local' | 'sync' | 'session';

export function browserStore(name: 'local' | 'sync'): KeyValueStore;
export function browserStore(name: 'session'): KeyValueStore | null;
export function browserStore(name: StorageAreaName): KeyValueStore | null {
  const area = (browser.storage as Partial<typeof browser.storage>)[name];
  if (!area) return null;
  return {
    get: async (keys) => (keys.length > 0 ? area.get([...keys]) : {}),
    set: (items) => area.set(items),
    remove: async (keys) => {
      if (keys.length > 0) await area.remove([...keys]);
    },
    watch: (callback) => {
      const listener = (changes: StorageChanges, areaName: string) => {
        if (areaName === name) callback(changes);
      };
      browser.storage.onChanged.addListener(listener);
      return () => browser.storage.onChanged.removeListener(listener);
    },
  };
}
