import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@project3/core/ports';
import { keyValueStoreContract } from '@project3/core/testing';
import { VOCABULARY_KEY, VocabularyStore, entryKey, parseMeta } from '@project3/core/vocabulary';
import { tauriKeyValueStore, type StoreLike } from '../tauri-store';

/** Stands in for the plugin's Store: values cross the IPC as JSON, `save()` is counted. */
function fakeStore() {
  const data = new Map<string, string>();
  const calls = { save: 0, set: 0 };
  let failSave = false;
  const store: StoreLike = {
    get: async <T,>(key: string) => (data.has(key) ? (JSON.parse(data.get(key) as string) as T) : undefined),
    set: async (key, value) => {
      calls.set++;
      data.set(key, JSON.stringify(value));
    },
    delete: async (key) => data.delete(key),
    save: async () => {
      calls.save++;
      if (failSave) throw new Error('disk full');
    },
  };
  return { store, calls, data, failOnSave: () => (failSave = true) };
}

describe('KeyValueStore contract: Tauri store adapter', () => {
  for (const c of keyValueStoreContract) {
    it(c.name, () => c.run(() => tauriKeyValueStore(fakeStore().store)));
  }
});

describe('tauriKeyValueStore', () => {
  it('saves the file once per set, after writing every key', async () => {
    const fake = fakeStore();
    const store = tauriKeyValueStore(fake.store);
    await store.set({ vocabulary: { rev: 1 }, 'vocab:ami': { word: 'ami' }, 'vocab:chat': { word: 'chat' } });
    expect(fake.calls).toEqual({ save: 1, set: 3 });
  });

  it('does not touch the file for an empty write or removing missing keys', async () => {
    const fake = fakeStore();
    const store = tauriKeyValueStore(fake.store);
    await store.set({});
    await store.set({ a: undefined });
    await store.remove(['missing']);
    expect(fake.calls.save).toBe(0);
  });

  it('rejects and does not notify when the file cannot be saved', async () => {
    const fake = fakeStore();
    const store = tauriKeyValueStore(fake.store);
    const seen: unknown[] = [];
    store.watch((changes) => seen.push(changes));
    fake.failOnSave();
    await expect(store.set({ a: 1 })).rejects.toThrow('disk full');
    expect(seen).toEqual([]);
    // The next operation still runs (the queue survives a failure).
    await expect(store.get(['a'])).resolves.toEqual({ a: 1 });
  });

  it('keeps null, which is a value and not a missing key', async () => {
    const store = tauriKeyValueStore(fakeStore().store);
    await store.set({ a: null });
    expect(await store.get(['a'])).toEqual({ a: null });
  });
});

describe('VocabularyStore over the Tauri adapter', () => {
  it('a watcher of the meta record finds the new entry already written', async () => {
    const local = tauriKeyValueStore(fakeStore().store);
    const notebook = new VocabularyStore({ local, legacy: createMemoryStore() }, () => 1);
    await notebook.ensureReady();
    const seen: unknown[] = [];
    local.watch((changes) => {
      if (!changes[VOCABULARY_KEY]) return;
      const meta = parseMeta(changes[VOCABULARY_KEY].newValue);
      // Read right away, as the notebook view does: the entry must already be stored.
      void local.get(Object.keys(meta?.index ?? {}).map(entryKey)).then((items) => seen.push(Object.keys(items)));
    });
    await notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await notebook.snapshot();
    expect(seen).toEqual([['vocab:ami']]);
  });
});
