import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../ports';
import { toggleBookmark, removeBookmark } from '../bookmarks';
import { LookupCache } from '../dictionary';
import { AnalysisCache, PracticeHistoryStore, type PracticeAttempt } from '../grammar';
import { VocabularyStore, VocabularySync } from '../vocabulary';

/**
 * Storage keys are released data (AGENTS.md, invariant 1). This pins every key the core
 * stores write or remove; a new or renamed key must be a deliberate change of this list
 * (and of docs/agent/architecture.md).
 */
const keyShape = (key: string) => key.replace(/^vocab:.*/, 'vocab:<id>').replace(/^lookup:.*/, 'lookup:<query>');

interface Recorded {
  written: Set<string>;
  removed: Set<string>;
}

function recording(store: KeyValueStore): KeyValueStore & { log: Recorded } {
  const log: Recorded = { written: new Set(), removed: new Set() };
  return {
    ...store,
    log,
    set: async (items) => {
      for (const key of Object.keys(items)) log.written.add(keyShape(key));
      await store.set(items);
    },
    remove: async (keys) => {
      for (const key of keys) log.removed.add(keyShape(key));
      await store.remove(keys);
    },
  };
}

const sorted = (keys: Set<string>) => [...keys].sort();

describe('storage keys (US-20)', () => {
  it('core writes and removes only the released keys, each in its own storage area', async () => {
    const fixture = JSON.parse(
      readFileSync(new URL('../vocabulary/__tests__/fixtures/legacy/b-bookmarks.json', import.meta.url), 'utf8')
    );
    // The extension passes storage.local, storage.sync (legacy vocabulary only) and storage.session.
    const local = recording(createMemoryStore({ ...fixture.local, lookupCache: { old: true } }));
    const sync = recording(createMemoryStore(fixture.sync));
    const session = recording(createMemoryStore());

    const vocabulary = new VocabularyStore({ local, legacy: sync }, () => 1);
    // US-25: notebook sync with the desktop app (tombstones of removed words in `vocabSync`).
    const server = { read: async () => ({ rev: 0, entries: [], deleted: {} }), write: async () => 'ok' as const };
    const vocabSync = new VocabularySync({ notebook: vocabulary, local, server, now: () => 1 });
    local.watch((changes) => vocabSync.onStorageChanged(changes));
    await vocabulary.apply({ op: 'save', draft: { word: 'chat' } });
    await vocabulary.apply({ op: 'review', id: 'chat', grade: 'remembered' });
    await vocabulary.apply({ op: 'remove', id: 'chat' });
    await vocabulary.importLegacy();
    await vocabSync.sync();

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

    expect(sorted(local.log.written)).toEqual([
      'bookmarks',
      'lookup:<query>',
      'lookupIndex',
      'practiceHistory',
      'vocab:<id>',
      'vocabSync',
      'vocabulary',
    ]);
    expect(sorted(local.log.removed)).toEqual(['lookupCache', 'practiceHistory', 'vocab:<id>']);
    // storage.sync is only read (legacy data is copied, never changed in place).
    expect(sorted(sync.log.written)).toEqual([]);
    expect(sorted(sync.log.removed)).toEqual([]);
    expect(sorted(session.log.written)).toEqual(['grammarAnalysisCache']);
    expect(sorted(session.log.removed)).toEqual([]);
  });
});
