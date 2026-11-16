import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserStore } from '../browser-store';

type Listener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;

/** Just enough of browser.storage: areas that record their calls, one onChanged event. */
function fakeBrowser(areas: ('local' | 'sync' | 'session')[]) {
  const calls: string[] = [];
  const listeners = new Set<Listener>();
  const area = (name: string) => ({
    get: vi.fn(async (keys: string[]) => {
      calls.push(`${name}.get ${keys.join(',')}`);
      return Object.fromEntries(keys.map((k) => [k, `${name}:${k}`]));
    }),
    set: vi.fn(async (items: Record<string, unknown>) => {
      calls.push(`${name}.set ${Object.keys(items).join(',')}`);
    }),
    remove: vi.fn(async (keys: string[]) => {
      calls.push(`${name}.remove ${keys.join(',')}`);
    }),
  });
  const storage: Record<string, unknown> = {
    onChanged: {
      addListener: (l: Listener) => listeners.add(l),
      removeListener: (l: Listener) => listeners.delete(l),
    },
  };
  for (const name of areas) storage[name] = area(name);
  vi.stubGlobal('browser', { storage });
  return { calls, emit: (changes: Record<string, { newValue?: unknown }>, name: string) => listeners.forEach((l) => l(changes, name)), listeners };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('browserStore', () => {
  it('passes reads and writes to its own area, one call each', async () => {
    const fake = fakeBrowser(['local', 'sync']);
    const local = browserStore('local');
    expect(await local.get(['a', 'b'])).toEqual({ a: 'local:a', b: 'local:b' });
    await local.set({ x: 1, y: 2 });
    await local.remove(['x']);
    await browserStore('sync').get(['dictionary']);
    expect(fake.calls).toEqual(['local.get a,b', 'local.set x,y', 'local.remove x', 'sync.get dictionary']);
  });

  it('skips the browser call for an empty key list', async () => {
    const fake = fakeBrowser(['local']);
    const local = browserStore('local');
    expect(await local.get([])).toEqual({});
    await local.remove([]);
    expect(fake.calls).toEqual([]);
  });

  it('is null for a missing area (storage.session on old Firefox)', () => {
    fakeBrowser(['local', 'sync']);
    expect(browserStore('session')).toBeNull();
  });

  it('watches changes of its area only, until stopped', () => {
    const fake = fakeBrowser(['local', 'sync']);
    const seen: unknown[] = [];
    const stop = browserStore('local').watch((changes) => seen.push(changes));
    fake.emit({ a: { newValue: 1 } }, 'local');
    fake.emit({ b: { newValue: 2 } }, 'sync');
    stop();
    fake.emit({ c: { newValue: 3 } }, 'local');
    expect(seen).toEqual([{ a: { newValue: 1 } }]);
    expect(fake.listeners.size).toBe(0);
  });
});
