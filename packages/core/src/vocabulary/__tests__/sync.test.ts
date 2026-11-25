import { describe, expect, it } from 'vitest';
import { createMemoryStore, type HttpFetch, type HttpRequestInit, type KeyValueStore } from '../../ports';
import type { VocabEntry } from '../../types';
import { VocabularyStore } from '../store';
import {
  httpSyncServer,
  mergeStates,
  TOMBSTONE_TTL_MS,
  VOCAB_SYNC_KEY,
  VocabularySync,
  type RemoteState,
  type SyncedState,
  type VocabSyncServer,
} from '../sync';

const DAY = 24 * 60 * 60 * 1000;

function entry(id: string, updatedAt: number, fields: Partial<VocabEntry> = {}): VocabEntry {
  return {
    id,
    word: id,
    lemma: id,
    pos: null,
    gender: null,
    ipa: null,
    definitions: [],
    note: '',
    contextSentence: null,
    sourceUrl: null,
    sourceTitle: null,
    status: 'new',
    saved: true,
    ignoreSpelling: false,
    createdAt: 1,
    updatedAt,
    reviewCount: 0,
    dueAt: 0,
    ease: 2.5,
    intervalDays: 0,
    ...fields,
  };
}

const state = (entries: VocabEntry[], deleted: Record<string, number> = {}): SyncedState => ({
  entries: Object.fromEntries(entries.map((e) => [e.id, e])),
  deleted,
});

describe('mergeStates (US-25)', () => {
  // Times below are a few ms after 0: well inside the tombstone lifetime.
  const now = 10 * DAY;

  it('keeps the words of both sides, the newer version of a word in both', () => {
    const merged = mergeStates(state([entry('ami', 5), entry('chat', 9, { status: 'known' })]), state([entry('chat', 7), entry('été', 3)]), now);
    expect(Object.keys(merged.entries).sort()).toEqual(['ami', 'chat', 'été']);
    expect(merged.entries.chat.status).toBe('known');
    expect(merged.deleted).toEqual({});
  });

  it('a removal wins over the version it removed, a later edit wins over the removal', () => {
    const removed = mergeStates(state([entry('ami', 5)]), state([], { ami: 6 }), now);
    expect(removed).toEqual({ entries: {}, deleted: { ami: 6 } });
    const edited = mergeStates(state([], { ami: 6 }), state([entry('ami', 8)]), now);
    expect(edited).toEqual(state([entry('ami', 8)]));
    // Same time: the removal wins (the word was removed as it was).
    expect(mergeStates(state([entry('ami', 6)]), state([], { ami: 6 }), now).entries).toEqual({});
  });

  it('keeps the later of two removal times', () => {
    expect(mergeStates(state([], { ami: 3 }), state([], { ami: 4 }), now).deleted).toEqual({ ami: 4 });
  });

  it('forgets removals older than the tombstone lifetime', () => {
    const old = now - TOMBSTONE_TTL_MS - 1;
    expect(mergeStates(state([], { ami: old, chat: now - DAY }), state([]), now).deleted).toEqual({ chat: now - DAY });
  });
});

/** The backend of the desktop app (backend/app/api/routes/vocabulary_sync.py), in memory. */
function fakeServer(initial: RemoteState = { rev: 0, entries: [], deleted: {} }) {
  let current: RemoteState = structuredClone(initial);
  const server: VocabSyncServer & {
    state: () => RemoteState;
    /** Another client writes `entries` (default: nothing new) without going through beforeWrite. */
    otherClientWrites: (entries?: VocabEntry[]) => void;
    beforeWrite?: () => void;
    down?: boolean;
    writes: number;
  } = {
    writes: 0,
    state: () => current,
    otherClientWrites(entries = []) {
      current = { rev: current.rev + 1, entries: [...current.entries, ...structuredClone(entries)], deleted: current.deleted };
    },
    async read() {
      if (server.down) throw new TypeError('Failed to fetch');
      return structuredClone(current);
    },
    async write(baseRev, next) {
      if (server.down) throw new TypeError('Failed to fetch');
      server.beforeWrite?.();
      if (baseRev !== current.rev) return 'conflict';
      server.writes += 1;
      current = { rev: current.rev + 1, entries: structuredClone(Object.values(next.entries)), deleted: { ...next.deleted } };
      return 'ok';
    },
  };
  return server;
}

/** One app (extension or desktop): a notebook, its sync, wired like the apps wire them. */
function app(server: VocabSyncServer, clock: { now: number }, local: KeyValueStore = createMemoryStore()) {
  const now = () => clock.now;
  const notebook = new VocabularyStore({ local, legacy: createMemoryStore() }, now);
  const sync = new VocabularySync({ notebook, local, server, now });
  local.watch((changes) => sync.onStorageChanged(changes));
  return { local, notebook, sync };
}

const ids = async (notebook: VocabularyStore) => Object.keys((await notebook.snapshot()).entries).sort();
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('VocabularySync (US-25)', () => {
  it('sends the words of a first sync and keeps them', async () => {
    const server = fakeServer();
    const clock = { now: 10 };
    const ext = app(server, clock);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami', definitions: ['copain'] } });

    expect(await ext.sync.sync()).toEqual({ status: 'synced', received: 0, sent: true });
    expect(server.state().rev).toBe(1);
    expect(server.state().entries.map((e) => [e.id, e.definitions])).toEqual([['ami', ['copain']]]);
    expect(await ids(ext.notebook)).toEqual(['ami']);
  });

  it('brings in the words of the other app, and sends nothing when nothing is new', async () => {
    const server = fakeServer({ rev: 4, entries: [entry('chat', 3, { note: 'miaou' })], deleted: {} });
    const desk = app(server, { now: 10 });
    expect(await desk.sync.sync()).toEqual({ status: 'synced', received: 1, sent: false });
    expect((await desk.notebook.snapshot()).entries.chat.note).toBe('miaou');
    expect(server.writes).toBe(0);
  });

  it('a word removed in one app is removed in the other, and does not come back', async () => {
    const server = fakeServer();
    const clock = { now: 10 };
    const ext = app(server, clock);
    const desk = app(server, clock);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await ext.sync.sync();
    await desk.sync.sync();
    expect(await ids(desk.notebook)).toEqual(['ami']);

    clock.now = 20;
    await desk.notebook.apply({ op: 'remove', id: 'ami' });
    await settle();
    expect(((await desk.local.get([VOCAB_SYNC_KEY]))[VOCAB_SYNC_KEY] as { deleted: unknown }).deleted).toEqual({ ami: 20 });
    await desk.sync.sync();
    expect(server.state().entries).toEqual([]);
    expect(server.state().deleted).toEqual({ ami: 20 });

    await ext.sync.sync();
    expect(await ids(ext.notebook)).toEqual([]);
    await ext.sync.sync();
    await desk.sync.sync();
    expect(await ids(desk.notebook)).toEqual([]);
  });

  it('unsaving a word that is not kept for spelling removes it everywhere too', async () => {
    const server = fakeServer();
    const clock = { now: 10 };
    const ext = app(server, clock);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await ext.sync.sync();
    clock.now = 11;
    await ext.notebook.apply({ op: 'unsave', id: 'ami' });
    await settle();
    await ext.sync.sync();
    expect(server.state().deleted).toEqual({ ami: 11 });
  });

  it('reads again and merges when the other app wrote in between (409)', async () => {
    const server = fakeServer();
    const clock = { now: 10 };
    const ext = app(server, clock);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    let once = true;
    server.beforeWrite = () => {
      if (!once) return;
      once = false;
      // The desktop app writes 'chat' between this read and this write.
      server.otherClientWrites([entry('chat', 9)]);
    };
    expect(await ext.sync.sync()).toEqual({ status: 'synced', received: 1, sent: true });
    expect(server.state().entries.map((e) => e.id).sort()).toEqual(['ami', 'chat']);
    expect(await ids(ext.notebook)).toEqual(['ami', 'chat']);
  });

  it('gives up after a few conflicts in a row', async () => {
    const server = fakeServer();
    const ext = app(server, { now: 10 });
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    server.beforeWrite = () => server.otherClientWrites();
    expect(await ext.sync.sync()).toEqual({ status: 'error', message: 'conflict' });
  });

  it('reports the desktop app as not running when the backend cannot be reached', async () => {
    const server = fakeServer();
    server.down = true;
    const ext = app(server, { now: 10 });
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    expect(await ext.sync.sync()).toEqual({ status: 'offline' });
    expect(await ids(ext.notebook)).toEqual(['ami']);
  });

  it('a local edit made during the sync is kept, not replaced by the older remote version', async () => {
    const clock = { now: 10 };
    const local = createMemoryStore();
    const notebook = new VocabularyStore({ local, legacy: createMemoryStore() }, () => clock.now);
    await notebook.apply({ op: 'save', draft: { word: 'ami' } });
    clock.now = 30;
    await notebook.apply({ op: 'update', id: 'ami', patch: { note: 'récent' } });
    // What the sync computed from older data: remote version at 20, a removal at 25.
    await notebook.applyRemote([entry('ami', 20, { note: 'ancien' })], {});
    await notebook.applyRemote([], { ami: 25 });
    expect((await notebook.snapshot()).entries.ami.note).toBe('récent');
  });

  it('ignores malformed entries from the server', async () => {
    const server = fakeServer({ rev: 1, entries: [{ nope: true } as unknown as VocabEntry, entry('chat', 3)], deleted: { x: 'hier' as unknown as number } });
    const desk = app(server, { now: 10 });
    expect(await desk.sync.sync()).toMatchObject({ status: 'synced', received: 1 });
    expect(await ids(desk.notebook)).toEqual(['chat']);
  });

  it('a word removed and saved again while a sync runs stays (review US-25 S1)', async () => {
    const server = fakeServer();
    const clock = { now: 1_000 };
    const ext = app(server, clock);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await ext.sync.sync();

    // A slow sync: the server answers only when `release` is called.
    let release: () => void = () => {};
    const read = server.read;
    server.read = () => new Promise((resolve) => (release = () => resolve(read())));
    const running = ext.sync.sync();
    await settle();
    clock.now = 2_100;
    await ext.notebook.apply({ op: 'remove', id: 'ami' });
    clock.now = 2_200;
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await settle();
    clock.now = 5_000; // the sync ends long after
    release();
    await running;
    server.read = read;

    await ext.sync.sync();
    await ext.sync.sync();
    expect(await ids(ext.notebook)).toEqual(['ami']);
  });

  it('forgets removals older than a year even when it never syncs (review US-25 S5)', async () => {
    const local = createMemoryStore({ [VOCAB_SYNC_KEY]: { deleted: { vieux: 1, recent: 400 * DAY } } });
    const clock = { now: 400 * DAY };
    const ext = app(fakeServer(), clock, local);
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await ext.notebook.apply({ op: 'remove', id: 'ami' });
    await settle();
    await settle();
    const deleted = ((await local.get([VOCAB_SYNC_KEY]))[VOCAB_SYNC_KEY] as { deleted: Record<string, number> }).deleted;
    expect(Object.keys(deleted).sort()).toEqual(['ami', 'recent']);
  });

  it('runs one sync at a time', async () => {
    const server = fakeServer();
    const ext = app(server, { now: 10 });
    await ext.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    const results = await Promise.all([ext.sync.sync(), ext.sync.sync()]);
    expect(results).toEqual([
      { status: 'synced', received: 0, sent: true },
      { status: 'synced', received: 0, sent: false },
    ]);
    expect(server.writes).toBe(1);
  });
});

describe('httpSyncServer (US-25)', () => {
  function fakeFetch(reply: (url: string, init?: HttpRequestInit) => { status: number; body?: unknown }) {
    const calls: Array<{ url: string; init?: HttpRequestInit }> = [];
    const fetch: HttpFetch = async (url, init) => {
      calls.push({ url, init });
      const { status, body } = reply(url, init);
      return { ok: status >= 200 && status < 300, status, statusText: '', json: async () => body, text: async () => JSON.stringify(body) };
    };
    return { fetch, calls };
  }

  it('reads and writes /api/vocabulary/sync with the field names of the backend', async () => {
    const { fetch, calls } = fakeFetch((_, init) => (init?.method === 'PUT' ? { status: 200, body: { rev: 3 } } : { status: 200, body: { rev: 2, entries: [], deleted: {} } }));
    const server = httpSyncServer(fetch, 'http://127.0.0.1:8000');
    expect(await server.read()).toEqual({ rev: 2, entries: [], deleted: {} });
    expect(await server.write(2, state([entry('ami', 1)], { chat: 4 }))).toBe('ok');
    expect(calls.map((c) => [c.init?.method ?? 'GET', c.url])).toEqual([
      ['GET', 'http://127.0.0.1:8000/api/vocabulary/sync'],
      ['PUT', 'http://127.0.0.1:8000/api/vocabulary/sync'],
    ]);
    expect(JSON.parse(calls[1].init!.body!)).toEqual({ base_rev: 2, entries: [entry('ami', 1)], deleted: { chat: 4 } });
  });

  it('turns 409 into a conflict and other failures into errors', async () => {
    expect(await httpSyncServer(fakeFetch(() => ({ status: 409 })).fetch, 'http://x').write(0, state([]))).toBe('conflict');
    await expect(httpSyncServer(fakeFetch(() => ({ status: 500 })).fetch, 'http://x').write(0, state([]))).rejects.toThrow('500');
    await expect(httpSyncServer(fakeFetch(() => ({ status: 404 })).fetch, 'http://x').read()).rejects.toThrow('404');
    await expect(httpSyncServer(fakeFetch(() => ({ status: 200, body: { rev: 'x' } })).fetch, 'http://x').read()).rejects.toThrow();
  });
});
