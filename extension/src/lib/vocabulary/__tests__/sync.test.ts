import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStore, type HttpFetch } from '@project3/core/ports';
import { VOCAB_SYNC_KEY, VocabularyStore } from '@project3/core/vocabulary';
import { createExtensionSync } from '../sync';

/** The desktop app's backend (/api/vocabulary/sync), in memory, at whatever address is asked. */
function fakeBackend() {
  const server = { rev: 0, entries: [] as Array<{ id: string }>, deleted: {} as Record<string, number>, urls: [] as string[], up: true };
  const fetch: HttpFetch = async (url, init) => {
    server.urls.push(url);
    if (!server.up) throw new TypeError('Failed to fetch');
    let status = 200;
    let body: unknown;
    if (init?.method === 'PUT') {
      const req = JSON.parse(init.body ?? '{}') as { base_rev: number; entries: Array<{ id: string }>; deleted: Record<string, number> };
      if (req.base_rev !== server.rev) status = 409;
      else {
        Object.assign(server, { rev: server.rev + 1, entries: req.entries, deleted: req.deleted });
        body = { rev: server.rev };
      }
    } else {
      body = { rev: server.rev, entries: server.entries, deleted: server.deleted };
    }
    return { ok: status === 200, status, statusText: '', json: async () => structuredClone(body), text: async () => JSON.stringify(body) };
  };
  return { server, fetch };
}

function setup(settings: { desktopSync: boolean; backendUrl: string }) {
  const local = createMemoryStore();
  const notebook = new VocabularyStore({ local, legacy: createMemoryStore() }, () => 1);
  const backend = fakeBackend();
  const sync = createExtensionSync({ local, notebook, fetch: backend.fetch, settings: async () => settings, now: () => 1 });
  local.watch((changes) => sync.onStorageChanged(changes));
  return { local, notebook, backend, sync, settings };
}

describe('extension notebook sync with the desktop app (US-25)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('does nothing while the option is off (no request to the backend)', async () => {
    const app = setup({ desktopSync: false, backendUrl: 'http://127.0.0.1:8000' });
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await app.sync.syncNow()).toEqual({ status: 'disabled' });
    expect(app.backend.server.urls).toEqual([]);
  });

  it('records removals even while the option is off, so they reach the desktop app later', async () => {
    const app = setup({ desktopSync: false, backendUrl: 'http://127.0.0.1:8000' });
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await app.notebook.apply({ op: 'remove', id: 'ami' });
    await vi.advanceTimersByTimeAsync(10);
    expect(((await app.local.get([VOCAB_SYNC_KEY]))[VOCAB_SYNC_KEY] as { deleted: object }).deleted).toEqual({ ami: 1 });
  });

  it('syncs with the backend address of the settings', async () => {
    const app = setup({ desktopSync: true, backendUrl: 'http://127.0.0.1:8123/' });
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    expect(await app.sync.syncNow()).toEqual({ status: 'synced', received: 0, sent: true });
    expect(app.backend.server.urls[0]).toBe('http://127.0.0.1:8123/api/vocabulary/sync');
    expect(app.backend.server.entries.map((e) => e.id)).toEqual(['ami']);
    expect(app.sync.last()).toEqual({ at: 1, result: { status: 'synced', received: 0, sent: true } });
  });

  it('syncs shortly after the notebook changes when the option is on', async () => {
    const app = setup({ desktopSync: true, backendUrl: 'http://127.0.0.1:8000' });
    await app.notebook.apply({ op: 'save', draft: { word: 'ami' } });
    await app.notebook.apply({ op: 'save', draft: { word: 'chat' } });
    expect(app.backend.server.urls).toEqual([]);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(app.backend.server.entries.map((e) => e.id).sort()).toEqual(['ami', 'chat']);
  });

  it('says the desktop app is not running when nothing answers', async () => {
    const app = setup({ desktopSync: true, backendUrl: 'http://127.0.0.1:8000' });
    app.backend.server.up = false;
    expect(await app.sync.syncNow()).toEqual({ status: 'offline' });
    expect(app.sync.last()?.result).toEqual({ status: 'offline' });
  });
});
