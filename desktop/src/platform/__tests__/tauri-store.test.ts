import { describe, expect, it } from 'vitest';
import { createMemoryStore, type StorageChanges } from '@project3/core/ports';
import { keyValueStoreContract } from '@project3/core/testing';
import { VOCABULARY_KEY, VocabularyStore, entryKey, parseMeta } from '@project3/core/vocabulary';
import { tauriKeyValueStore, type ChangeBus, type StoreLike } from '../tauri-store';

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

/** Two windows: each has its adapter over the same Rust store, linked by an event channel. */
function twoWindows() {
  const fake = fakeStore();
  const subscribers = new Map<string, (changes: StorageChanges) => void>();
  const published: string[] = [];
  const bus = (label: string): ChangeBus => ({
    publish(changes) {
      published.push(label);
      // Events reach every window, the sender included (Tauri `emit`).
      const payload = JSON.parse(JSON.stringify(changes)) as StorageChanges;
      for (const [to, callback] of subscribers) if (to !== label) queueMicrotask(() => callback(payload));
    },
    subscribe(callback) {
      subscribers.set(label, callback);
      return () => subscribers.delete(label);
    },
  });
  return { fake, published, main: tauriKeyValueStore(fake.store, bus('main')), popup: tauriKeyValueStore(fake.store, bus('popup')) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('tauriKeyValueStore across windows (US-22)', () => {
  it("reports another window's write once, with every key", async () => {
    const { main, popup } = twoWindows();
    const seen: StorageChanges[] = [];
    main.watch((changes) => seen.push(changes));
    await popup.set({ vocabulary: { rev: 1 }, 'vocab:ami': { word: 'ami' } });
    await settle();
    expect(seen).toEqual([{ vocabulary: { newValue: { rev: 1 } }, 'vocab:ami': { newValue: { word: 'ami' } } }]);
  });

  it('reports removals, and the data is already readable', async () => {
    const { main, popup } = twoWindows();
    await popup.set({ a: 1, b: 2 });
    await settle();
    const seen: unknown[] = [];
    main.watch((changes) => void main.get(['a', 'b']).then((items) => seen.push({ changes, items })));
    await popup.remove(['a', 'missing']);
    await settle();
    await settle();
    expect(seen).toEqual([{ changes: { a: { oldValue: 1 } }, items: { b: 2 } }]);
  });

  it('does not report a window its own writes twice', async () => {
    const { main } = twoWindows();
    const seen: unknown[] = [];
    main.watch((changes) => seen.push(changes));
    await main.set({ a: 1 });
    await settle();
    expect(seen).toHaveLength(1);
  });

  it('publishes nothing for an empty write or a failed save', async () => {
    const { fake, main, published } = twoWindows();
    await main.set({});
    await main.remove(['missing']);
    fake.failOnSave();
    await expect(main.set({ a: 1 })).rejects.toThrow('disk full');
    expect(published).toEqual([]);
  });

  it("a notebook drops its copy when the other window's notebook writes", async () => {
    const { main, popup } = twoWindows();
    const mainBook = new VocabularyStore({ local: main, legacy: createMemoryStore() }, () => 1);
    const popupBook = new VocabularyStore({ local: popup, legacy: createMemoryStore() }, () => 1);
    for (const [local, book] of [[main, mainBook], [popup, popupBook]] as const) {
      local.watch((changes) => {
        if (changes[VOCABULARY_KEY]) book.onStorageChanged(changes[VOCABULARY_KEY].newValue);
      });
    }
    await mainBook.ensureReady();
    await popupBook.apply({ op: 'save', draft: { word: 'chat' } });
    await settle();
    await mainBook.apply({ op: 'save', draft: { word: 'ami' } });
    await settle();
    expect(Object.keys((await popupBook.snapshot()).entries).sort()).toEqual(['ami', 'chat']);
    expect(Object.keys((await mainBook.snapshot()).entries).sort()).toEqual(['ami', 'chat']);
  });
});
