import { describe, expect, it } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../../ports';
import { MAX_PRACTICE_HISTORY, PRACTICE_HISTORY_KEY, type PracticeAttempt } from '../practice';
import { PracticeHistoryStore } from '../practice-history';

function attempt(id: string, createdAt = 1): PracticeAttempt {
  return {
    id,
    createdAt,
    ruleId: 'futur_proche',
    ruleName: 'Futur proche',
    sentence: `Je vais partir (${id}).`,
    isCorrect: true,
    usesConstruct: true,
    corrected: null,
    comment: '',
    errors: [],
    aiFeedback: false,
    sourceUrl: null,
    sourceTitle: null,
  };
}

describe('PracticeHistoryStore (US-19 history, US-20 store)', () => {
  it('keeps both of two attempts added at once, newest first', async () => {
    const store = createMemoryStore();
    const history = new PracticeHistoryStore(store);
    await Promise.all([history.add(attempt('a')), history.add(attempt('b'))]);
    expect((await history.list()).map((a) => a.id)).toEqual(['b', 'a']);
    expect(Object.keys(store.data)).toEqual([PRACTICE_HISTORY_KEY]);
  });

  it('caps the history', async () => {
    const old = Array.from({ length: MAX_PRACTICE_HISTORY }, (_, i) => attempt(`old${i}`));
    const history = new PracticeHistoryStore(createMemoryStore({ [PRACTICE_HISTORY_KEY]: old }));
    await history.add(attempt('new'));
    const list = await history.list();
    expect(list).toHaveLength(MAX_PRACTICE_HISTORY);
    expect(list[0].id).toBe('new');
  });

  it('drops malformed stored attempts', async () => {
    const history = new PracticeHistoryStore(createMemoryStore({ [PRACTICE_HISTORY_KEY]: [attempt('ok'), { id: 3 }, null] }));
    expect((await history.list()).map((a) => a.id)).toEqual(['ok']);
  });

  it('a failed write rejects, the next one still runs', async () => {
    const memory = createMemoryStore();
    let fail = true;
    const flaky: KeyValueStore = {
      ...memory,
      set: async (items) => {
        if (fail) {
          fail = false;
          throw new Error('quota');
        }
        await memory.set(items);
      },
    };
    const history = new PracticeHistoryStore(flaky);
    await expect(history.add(attempt('a'))).rejects.toThrow('quota');
    await history.add(attempt('b'));
    expect((await history.list()).map((a) => a.id)).toEqual(['b']);
  });

  it('clear removes the key; watchers get the new list, an empty one when cleared', async () => {
    const store = createMemoryStore();
    const history = new PracticeHistoryStore(store);
    const seen: string[][] = [];
    const unwatch = history.watch((list) => seen.push(list.map((a) => a.id)));
    await history.add(attempt('a'));
    await store.set({ other: 1 });
    await history.clear();
    unwatch();
    await history.add(attempt('b'));
    expect(seen).toEqual([['a'], []]);
    expect(store.data[PRACTICE_HISTORY_KEY]).toHaveLength(1);
  });
});
