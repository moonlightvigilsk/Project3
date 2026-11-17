import { describe, expect, it } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../../ports';
import { keyValueStoreContract } from '../index';

describe('KeyValueStore contract: createMemoryStore', () => {
  for (const c of keyValueStoreContract) {
    it(c.name, () => c.run(() => createMemoryStore()));
  }
});

// The checks must fail on a store that breaks the rule they test, or they prove nothing.
describe('KeyValueStore contract catches broken stores', () => {
  const caseNamed = (name: string) => {
    const found = keyValueStoreContract.find((c) => c.name.startsWith(name));
    if (!found) throw new Error(`no contract case "${name}"`);
    return found;
  };

  it('a store that notifies once per key', async () => {
    const perKey = (): KeyValueStore => {
      const inner = createMemoryStore();
      return {
        ...inner,
        set: async (items) => {
          for (const [key, value] of Object.entries(items)) await inner.set({ [key]: value });
        },
      };
    };
    await expect(caseNamed('set notifies once').run(perKey)).rejects.toThrow(/notifications/);
  });

  it('a store that shares references with the caller', async () => {
    const shared = (): KeyValueStore => {
      const data: Record<string, unknown> = {};
      return {
        ...createMemoryStore(),
        get: async (keys) => Object.fromEntries(keys.filter((k) => k in data).map((k) => [k, data[k]])),
        set: async (items) => void Object.assign(data, items),
      };
    };
    await expect(caseNamed('set writes every item').run(shared)).rejects.toThrow(/stored values|read copy/);
  });

  it('a store that keeps watching after stop', async () => {
    const leaky = (): KeyValueStore => {
      const inner = createMemoryStore();
      return { ...inner, watch: (cb) => (inner.watch(cb), () => undefined) };
    };
    await expect(caseNamed('the function returned by watch').run(leaky)).rejects.toThrow(/notifications received/);
  });
});
