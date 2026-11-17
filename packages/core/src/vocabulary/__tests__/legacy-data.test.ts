import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createMemoryStore, type KeyValueStore } from '../../ports';
import { getBookmarks } from '../../bookmarks';
import { assembleVocabulary, parseMeta, VOCABULARY_KEY } from '../model';
import { VocabularyStore } from '../store';

/**
 * US-20: data written by earlier versions must load exactly as before the move to core.
 * Each `fixtures/legacy/<name>.json` holds storage.local and storage.sync as an older version
 * left them; `<name>.expected.json` is what the VocabularyStore of tag `pre-us-20` produced
 * from it (calls and final storage). Do not regenerate these files from the current code.
 */
const DIR = new URL('./fixtures/legacy/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, DIR), 'utf8'));

interface Calls {
  set: string[][];
  remove: string[][];
}

function recording(store: KeyValueStore, calls: Calls): KeyValueStore {
  return {
    ...store,
    set: async (items) => {
      calls.set.push(Object.keys(items));
      await store.set(items);
    },
    remove: async (keys) => {
      calls.remove.push([...keys]);
      await store.remove(keys);
    },
  };
}

async function load(name: string) {
  const fixture = read(`${name}.json`);
  const local = createMemoryStore(fixture.local);
  const sync = createMemoryStore(fixture.sync);
  const firstLoad: Calls = { set: [], remove: [] };
  await new VocabularyStore({ local: recording(local, firstLoad), legacy: sync }, () => fixture.now).ensureReady();
  // Service worker restart: a new instance reads what was stored and writes nothing.
  const restart: Calls = { set: [], remove: [] };
  await new VocabularyStore({ local: recording(local, restart), legacy: sync }, () => fixture.now).ensureReady();
  return { local, sync, firstLoad, restart, expected: read(`${name}.expected.json`) };
}

const FIXTURES = readdirSync(DIR)
  .filter((f) => f.endsWith('.json') && !f.endsWith('.expected.json'))
  .map((f) => f.replace(/\.json$/, ''))
  .sort();

describe('legacy data (US-20: same result as before the move to core)', () => {
  it('has the fixtures of every earlier layout', () => {
    expect(FIXTURES).toEqual([
      'a-dictionary',
      'b-bookmarks',
      'c-vocabulary-v1',
      'd-vocabulary-v2',
      'e-vocabulary-v2-new-legacy-word',
    ]);
  });

  it.each(FIXTURES)('%s: same writes, records, keys and rev', async (name) => {
    const { local, sync, firstLoad, restart, expected } = await load(name);
    expect(firstLoad).toEqual(expected.firstLoad);
    expect(restart).toEqual({ set: [], remove: [] });
    expect(Object.keys(local.data).sort()).toEqual(Object.keys(expected.local).sort());
    expect(local.data).toEqual(expected.local);
    expect(sync.data).toEqual(expected.sync);
    expect(parseMeta(local.data[VOCABULARY_KEY])?.rev).toBe(parseMeta(expected.local[VOCABULARY_KEY])?.rev);
  });

  it('a: the old dictionary becomes ignored-spelling words; sync is left as a backup', async () => {
    const { local, sync } = await load('a-dictionary');
    const meta = parseMeta(local.data[VOCABULARY_KEY])!;
    expect(meta.rev).toBe(1);
    expect(meta.importedLegacy).toEqual(['textchecker', 'côté', 'hanoï', 'coté', 'café']);
    const entries = Object.values(assembleVocabulary(meta, local.data).entries);
    expect(entries.every((e) => e.ignoreSpelling && !e.saved)).toBe(true);
    expect(sync.data.dictionary).toEqual(read('a-dictionary.json').sync.dictionary);
  });

  it('b: word bookmarks move to the notebook, grammar cards and resources stay bookmarks', async () => {
    const { local } = await load('b-bookmarks');
    const meta = parseMeta(local.data[VOCABULARY_KEY])!;
    expect(meta.rev).toBe(1);
    const state = assembleVocabulary(meta, local.data);
    expect(state.entries.manger).toMatchObject({ saved: true, pos: 'verbe', ipa: 'mɑ̃.ʒe', createdAt: 1760000000000 });
    expect(state.entries.ami).toMatchObject({ saved: true, ignoreSpelling: true });
    expect((await getBookmarks(local)).map((b) => b.id)).toEqual([
      'grammar:futur_proche',
      'resource:https://www.lawlessfrench.com/grammar/near-future/',
    ]);
    expect(local.data.chatSessions).toEqual(read('b-bookmarks.json').local.chatSessions);
  });

  it('c: version 1 is split into one key per word, malformed entries dropped', async () => {
    const { local } = await load('c-vocabulary-v1');
    const meta = parseMeta(local.data[VOCABULARY_KEY])!;
    expect(meta.rev).toBe(1);
    expect(Object.keys(meta.index).sort()).toEqual(['maison', 'manger', 'textchecker']);
    const v1 = read('c-vocabulary-v1.json').local.vocabulary.entries;
    expect(local.data['vocab:manger']).toEqual(v1.manger);
  });

  it('d: version 2 is read as is: nothing written, rev unchanged', async () => {
    const { local, firstLoad } = await load('d-vocabulary-v2');
    expect(firstLoad).toEqual({ set: [], remove: [] });
    expect(local.data).toEqual(read('d-vocabulary-v2.json').local);
    expect(parseMeta(local.data[VOCABULARY_KEY])!.rev).toBe(7);
  });

  it('e: a word added to the old dictionary later is imported once (rev + 1)', async () => {
    const { local, firstLoad } = await load('e-vocabulary-v2-new-legacy-word');
    expect(firstLoad.set).toEqual([['vocab:bonjour', 'vocabulary']]);
    expect(parseMeta(local.data[VOCABULARY_KEY])!.rev).toBe(4);
  });
});
