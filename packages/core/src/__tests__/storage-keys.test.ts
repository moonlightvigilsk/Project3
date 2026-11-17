import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../ports';
import { toggleBookmark, removeBookmark } from '../bookmarks';
import { LookupCache } from '../dictionary';
import { AnalysisCache, PracticeHistoryStore, type PracticeAttempt } from '../grammar';
import { VocabularyStore } from '../vocabulary';

/**
 * Storage keys are released data (AGENTS.md, invariant 1). This pins every key the core
 * stores write or remove; a new or renamed key must be a deliberate change of this list
 * (and of docs/agent/architecture.md).
 */
const keyShape = (key: string) => key.replace(/^vocab:.*/, 'vocab:<id>').replace(/^lookup:.*/, 'lookup:<query>');

function recording(store: KeyValueStore, written: Set<string>, removed: Set<string>): KeyValueStore {
  return {
    ...store,
    set: async (items) => {
      for (const key of Object.keys(items)) written.add(keyShape(key));
      await store.set(items);
    },
    remove: async (keys) => {
      for (const key of keys) removed.add(keyShape(key));
      await store.remove(keys);
    },
  };
}

describe('storage keys (US-20)', () => {
  it('core writes and removes only the released keys', async () => {
    const written = new Set<string>();
    const removed = new Set<string>();
    const fixture = JSON.parse(
      readFileSync(new URL('../vocabulary/__tests__/fixtures/legacy/b-bookmarks.json', import.meta.url), 'utf8')
    );
    const local = recording(createMemoryStore({ ...fixture.local, lookupCache: { old: true } }), written, removed);
    const sync = recording(createMemoryStore(fixture.sync), written, removed);
    const session = recording(createMemoryStore(), written, removed);

    const vocabulary = new VocabularyStore({ local, legacy: sync }, () => 1);
    await vocabulary.apply({ op: 'save', draft: { word: 'chat' } });
    await vocabulary.apply({ op: 'review', id: 'chat', grade: 'remembered' });
    await vocabulary.apply({ op: 'remove', id: 'chat' });
    await vocabulary.importLegacy();

    const card = { id: 'grammar:x', kind: 'grammar' as const, title: 'x' };
    await toggleBookmark(local, card, () => 1);
    await removeBookmark(local, card.id);

    const history = new PracticeHistoryStore(local);
    await history.add({ id: 'a', createdAt: 1, ruleId: 'r', sentence: 's' } as PracticeAttempt);
    await history.clear();

    const lookups = new LookupCache(local, () => 1);
    await lookups.set('manger', { status: 'not_found', word: 'manger' });
    await lookups.get('manger');

    await new AnalysisCache(session).set('http://127.0.0.1:8000', 'Je vais partir.', { sentence: 'Je vais partir.', structures: [] });

    expect([...written].sort()).toEqual([
      'bookmarks',
      'grammarAnalysisCache',
      'lookup:<query>',
      'lookupIndex',
      'practiceHistory',
      'vocab:<id>',
      'vocabulary',
    ]);
    expect([...removed].sort()).toEqual(['lookupCache', 'practiceHistory', 'vocab:<id>']);
  });
});
