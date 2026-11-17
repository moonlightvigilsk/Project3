import type { KeyValueStore, StorageChanges } from '../ports';

/**
 * The `KeyValueStore` contract (src/ports/key-value-store.ts) as runnable checks, so every
 * adapter is tested against the same rules (US-21): `createMemoryStore` in core, the Tauri
 * store in desktop/. Plain functions that throw, no test framework: a test file runs each
 * case with its own `it()`.
 *
 * `make` returns a fresh, empty store for each case.
 */
export interface ContractCase {
  name: string;
  run(make: () => Promise<KeyValueStore> | KeyValueStore): Promise<void>;
}

/** JSON with sorted object keys, so equal data compares equal whatever the key order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v
  );
}

function same(actual: unknown, expected: unknown, what: string): void {
  if (canonical(actual) !== canonical(expected)) {
    throw new Error(`${what}: expected ${canonical(expected)}, got ${canonical(actual)}`);
  }
}

/** Lets an adapter that notifies asynchronously deliver its notification. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function recording(store: KeyValueStore): Promise<{ calls: StorageChanges[]; stop: () => void }> {
  const calls: StorageChanges[] = [];
  const stop = store.watch((changes) => calls.push(changes));
  return { calls, stop };
}

export const keyValueStoreContract: ContractCase[] = [
  {
    name: 'get returns only the keys that have a value',
    async run(make) {
      const store = await make();
      same(await store.get(['a', 'b']), {}, 'empty store');
      await store.set({ a: 1 });
      same(await store.get(['a', 'b']), { a: 1 }, 'one key set');
      same(await store.get([]), {}, 'no keys asked');
    },
  },
  {
    name: 'set writes every item; values are JSON copies',
    async run(make) {
      const store = await make();
      const entry = { word: 'ami', tags: ['nom'], meta: { rev: 1 } };
      await store.set({ vocabulary: { rev: 1 }, 'vocab:ami': entry, empty: '', zero: 0, no: false, nothing: null });
      entry.tags.push('changed after set');
      const got = await store.get(['vocabulary', 'vocab:ami', 'empty', 'zero', 'no', 'nothing']);
      same(
        got,
        { vocabulary: { rev: 1 }, 'vocab:ami': { word: 'ami', tags: ['nom'], meta: { rev: 1 } }, empty: '', zero: 0, no: false, nothing: null },
        'stored values'
      );
      (got['vocab:ami'] as { tags: string[] }).tags.push('changed after get');
      same((await store.get(['vocab:ami']))['vocab:ami'], { word: 'ami', tags: ['nom'], meta: { rev: 1 } }, 'value after changing a read copy');
    },
  },
  {
    name: 'set with an undefined value leaves that key out',
    async run(make) {
      const store = await make();
      await store.set({ a: 1, b: undefined });
      same(await store.get(['a', 'b']), { a: 1 }, 'stored values');
    },
  },
  {
    name: 'set notifies once, with every key it wrote',
    async run(make) {
      const store = await make();
      await store.set({ a: 1 });
      const { calls, stop } = await recording(store);
      await store.set({ a: 2, b: 'x' });
      await settle();
      stop();
      same(calls, [{ a: { oldValue: 1, newValue: 2 }, b: { newValue: 'x' } }], 'notifications');
    },
  },
  {
    name: 'remove deletes the keys and notifies those that existed',
    async run(make) {
      const store = await make();
      await store.set({ a: 1, b: 2 });
      const { calls, stop } = await recording(store);
      await store.remove(['a', 'missing']);
      await store.remove(['missing']);
      await settle();
      stop();
      same(await store.get(['a', 'b']), { b: 2 }, 'values after remove');
      same(calls, [{ a: { oldValue: 1 } }], 'notifications');
    },
  },
  {
    name: 'the function returned by watch stops the notifications',
    async run(make) {
      const store = await make();
      const { calls, stop } = await recording(store);
      await store.set({ a: 1 });
      await settle();
      stop();
      await store.set({ a: 2 });
      await store.remove(['a']);
      await settle();
      same(calls.length, 1, 'notifications received');
    },
  },
  {
    name: 'writes run in the order they were called',
    async run(make) {
      const store = await make();
      await Promise.all([store.set({ a: 1 }), store.set({ a: 2 }), store.remove(['a']), store.set({ a: 3 })]);
      same(await store.get(['a']), { a: 3 }, 'final value');
    },
  },
];
