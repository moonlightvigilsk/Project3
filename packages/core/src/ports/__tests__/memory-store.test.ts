import { describe, expect, it } from 'vitest';
import { createMemoryStore, readKey, type HttpFetch, type StorageChanges } from '../index';

describe('createMemoryStore', () => {
  it('returns only the keys that have a value', async () => {
    const store = createMemoryStore({ a: 1, b: { x: [1, 2] } });
    expect(await store.get(['a', 'b', 'missing'])).toEqual({ a: 1, b: { x: [1, 2] } });
    expect(await store.get([])).toEqual({});
    expect(await readKey(store, 'missing')).toBeUndefined();
  });

  it('copies values as JSON in and out, like chrome.storage', async () => {
    const value = { list: [1], skip: undefined };
    const store = createMemoryStore();
    await store.set({ v: value });
    value.list.push(2);
    const read = (await store.get(['v'])).v as { list: number[] };
    expect(read).toEqual({ list: [1] });
    expect('skip' in read).toBe(false);
    read.list.push(3);
    expect(await readKey(store, 'v')).toEqual({ list: [1] });
  });

  it('reports each set as one change with old and new values, and removals of existing keys', async () => {
    const store = createMemoryStore({ a: 1 });
    const seen: StorageChanges[] = [];
    const stop = store.watch((c) => seen.push(c));
    await store.set({ a: 2, b: 'x' });
    await store.remove(['b', 'never']);
    await store.remove(['never']);
    expect(seen).toEqual([{ a: { oldValue: 1, newValue: 2 }, b: { newValue: 'x' } }, { b: { oldValue: 'x' } }]);
    stop();
    await store.set({ a: 3 });
    expect(seen).toHaveLength(2);
    expect(store.data).toEqual({ a: 3 });
  });

  it('exposes the live data for tests', async () => {
    const store = createMemoryStore({ a: 1 });
    delete store.data.a; // changed from outside, no notification
    expect(await store.get(['a'])).toEqual({});
  });
});

describe('HttpFetch', () => {
  it('accepts the global fetch', () => {
    // Type-level check (Node's fetch here, the browser's in the extension build).
    const f: HttpFetch = (url, init) => fetch(url, init);
    expect(typeof f).toBe('function');
  });
});
