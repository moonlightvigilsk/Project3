import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore, type HttpFetch } from '@project3/core/ports';
import { VOCAB_SYNC_KEY, VocabularyStore } from '@project3/core/vocabulary';
import { startDesktopSync, type BackendStatus, type DesktopSync } from '../desktop-sync';

/** /api/vocabulary/sync of the bundled backend, in memory, behind `fetch`. */
function fakeBackend() {
  const server = {
    rev: 0,
    entries: [] as Array<{ id: string }>,
    deleted: {} as Record<string, number>,
    reads: 0,
    writes: 0,
    /** While set, requests wait for it (a slow backend); `gateWrites`: only writes do. */
    gate: null as Promise<void> | null,
    gateWrites: false,
  };
  const fetch: HttpFetch = async (url, init) => {
    expect(url).toBe('http://127.0.0.1:8000/api/vocabulary/sync');
    if (server.gate && (!server.gateWrites || init?.method === 'PUT')) await server.gate;
    let status = 200;
    let body: unknown;
    if (init?.method === 'PUT') {
      const req = JSON.parse(init.body ?? '{}') as { base_rev: number; entries: Array<{ id: string }>; deleted: Record<string, number> };
      if (req.base_rev !== server.rev) status = 409;
      else {
        server.writes += 1;
        Object.assign(server, { rev: server.rev + 1, entries: req.entries, deleted: req.deleted });
        body = { rev: server.rev };
      }
    } else {
      server.reads += 1;
      body = { rev: server.rev, entries: server.entries, deleted: server.deleted };
    }
    return { ok: status === 200, status, statusText: '', json: async () => structuredClone(body), text: async () => JSON.stringify(body) };
  };
  return { server, fetch };
}

function setup(statuses: BackendStatus[]) {
  const local = createMemoryStore();
  const clock = { now: 1 };
  const notebook = new VocabularyStore({ local, legacy: createMemoryStore() }, () => clock.now);
  const backend = fakeBackend();
  let i = 0;
  const backendStatus = async () => statuses[Math.min(i++, statuses.length - 1)];
  const sync = startDesktopSync({ local, notebook, fetch: backend.fetch, backendStatus, now: () => clock.now });
  return { local, notebook, backend, sync, clock };
}

const RUNNING: BackendStatus = { state: 'running', url: 'http://127.0.0.1:8000', bundled: true };

describe('desktop notebook sync (US-25)', () => {
  let sync: DesktopSync | undefined;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    sync?.stop();
    vi.useRealTimers();
  });

  it('waits while the backend starts, then syncs', async () => {
    const app = setup([{ state: 'starting' }, { state: 'starting' }, RUNNING]);
    sync = app.sync;
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await vi.advanceTimersByTimeAsync(100);
    expect(app.backend.server.reads).toBe(0);
    expect(sync.status().backend).toEqual({ state: 'starting' });

    await vi.advanceTimersByTimeAsync(5_000);
    expect(sync.status().backend).toEqual(RUNNING);
    expect(app.backend.server.entries.map((e) => e.id)).toEqual(['ami']);
    expect(sync.status().last).toEqual({ at: 1, result: { status: 'synced', received: 0, sent: true } });
  });

  it('syncs shortly after the notebook changes, once for several changes', async () => {
    const app = setup([RUNNING]);
    sync = app.sync;
    await vi.advanceTimersByTimeAsync(100);
    const reads = app.backend.server.reads;
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await app.notebook.apply({ op: 'save', draft: { word: 'chat' } });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(app.backend.server.entries.map((e) => e.id).sort()).toEqual(['ami', 'chat']);
    // The sync's own writes (tombstones, words received) do not start sync after sync forever.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(app.backend.server.reads - reads).toBeLessThanOrEqual(2);
  });

  it('fetches the changes of the extension regularly', async () => {
    const app = setup([RUNNING]);
    sync = app.sync;
    await vi.advanceTimersByTimeAsync(100);
    app.backend.server.rev += 1;
    app.backend.server.entries = [{ id: 'été', word: 'été', lemma: 'été', saved: true, updatedAt: 5, createdAt: 5 } as never];
    await vi.advanceTimersByTimeAsync(31_000);
    expect(Object.keys((await app.notebook.snapshot()).entries)).toEqual(['été']);
  });

  it('records removals even before the backend answers', async () => {
    const app = setup([{ state: 'starting' }]);
    sync = app.sync;
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await app.notebook.apply({ op: 'remove', id: 'ami' });
    await vi.advanceTimersByTimeAsync(100);
    expect(((await app.local.get([VOCAB_SYNC_KEY]))[VOCAB_SYNC_KEY] as { deleted: object }).deleted).toEqual({ ami: 1 });
  });

  it('stops asking when the port is taken, and says so', async () => {
    const status: BackendStatus = { state: 'portTaken', port: 8000 };
    const app = setup([{ state: 'starting' }, status]);
    sync = app.sync;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sync.status()).toEqual({ backend: status, last: null });
    expect(app.backend.server.reads).toBe(0);
  });

  it('keeps asking after a failure: a slow backend that answers late still syncs (review US-25 N5)', async () => {
    const failed: BackendStatus = { state: 'failed', message: 'no answer after 90 s' };
    const app = setup([{ state: 'starting' }, failed, failed, RUNNING]);
    sync = app.sync;
    await vi.advanceTimersByTimeAsync(3_000);
    expect(sync.status()).toEqual({ backend: failed, last: null });
    await vi.advanceTimersByTimeAsync(30_000);
    expect(sync.status().backend).toEqual(RUNNING);
    expect(sync.status().last?.result.status).toBe('synced');
  });

  it('a change made while a sync runs is sent soon after (review US-25 N3)', async () => {
    const app = setup([RUNNING]);
    sync = app.sync;
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await vi.advanceTimersByTimeAsync(3_000);
    expect(app.backend.server.entries.map((e) => e.id)).toEqual(['ami']);

    let release: () => void = () => {};
    app.backend.server.gateWrites = true;
    app.backend.server.gate = new Promise((resolve) => (release = resolve));
    app.clock.now = 2;
    await app.notebook.apply({ op: 'update', id: 'ami', patch: { note: 'copain' } });
    await vi.advanceTimersByTimeAsync(2_000); // that sync now waits on its write
    app.clock.now = 3;
    await app.notebook.apply({ op: 'save', draft: { word: 'chat' } });
    app.backend.server.gate = null;
    release();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(app.backend.server.entries.map((e) => e.id).sort()).toEqual(['ami', 'chat']);
  });

  it('stopped during the first sync: no regular sync is left running (review US-25 N7)', async () => {
    const app = setup([RUNNING]);
    sync = app.sync;
    let release: () => void = () => {};
    app.backend.server.gate = new Promise((resolve) => (release = resolve));
    await vi.advanceTimersByTimeAsync(100);
    sync.stop();
    app.backend.server.gate = null;
    release();
    await vi.advanceTimersByTimeAsync(100);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tells subscribers about each change of status', async () => {
    const app = setup([{ state: 'starting' }, RUNNING]);
    sync = app.sync;
    const seen: string[] = [];
    sync.subscribe((s) => seen.push(`${s.backend?.state}/${s.last?.result.status ?? '-'}`));
    await vi.advanceTimersByTimeAsync(5_000);
    // The first sync creates the stored notebook (migration of an empty store), which asks for
    // one more sync: same status again.
    expect([...new Set(seen)]).toEqual(['starting/-', 'running/-', 'running/synced']);
    expect(seen.length).toBeLessThanOrEqual(4);
  });
});
