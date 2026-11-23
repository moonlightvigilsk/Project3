import { describe, expect, it } from 'vitest';
import { DEFAULT_SOURCE_PREFS } from '@project3/core/types';
import { withDefaultSettings, DEFAULT_SETTINGS } from '@/types';

// Moved from selection/__tests__/selection-info.test.ts and dictionary/__tests__/sources.test.ts
// when those modules went to packages/core (US-20).
describe('withDefaultSettings', () => {
  it('adds selectionLookup to settings saved by older versions', () => {
    const old = { ...DEFAULT_SETTINGS } as Partial<typeof DEFAULT_SETTINGS>;
    delete old.selectionLookup;
    const merged = withDefaultSettings({ ...old, checkMode: 'ondemand' });
    expect(merged.checkMode).toBe('ondemand');
    expect(merged.selectionLookup).toMatchObject({ enabled: true, trigger: 'button' });
  });

  it('keeps user choices and fills only missing nested fields', () => {
    const merged = withDefaultSettings({
      selectionLookup: { trigger: 'alt' } as never,
    });
    expect(merged.selectionLookup).toMatchObject({ enabled: true, trigger: 'alt' });
  });

  it('returns defaults when nothing is stored', () => {
    expect(withDefaultSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});

describe('withDefaultSettings: dictionary sources (US-03)', () => {
  it('never throws on corrupted stored settings', () => {
    for (const sources of [{}, 'larousse', 42, null, [null, 7, { id: 1 }]]) {
      const merged = withDefaultSettings({ selectionLookup: { sources } } as never);
      expect(merged.selectionLookup.sources).toEqual(DEFAULT_SOURCE_PREFS);
    }
  });

  it('adds default sources to settings saved before US-03 without sharing the default array', () => {
    const merged = withDefaultSettings({ selectionLookup: { enabled: false, trigger: 'alt' } as never });
    expect(merged.selectionLookup).toEqual({ enabled: false, trigger: 'alt', sources: DEFAULT_SOURCE_PREFS });
    merged.selectionLookup.sources[0].enabled = false;
    expect(DEFAULT_SOURCE_PREFS[0].enabled).toBe(true);
  });
});

describe('withDefaultSettings: desktop sync (US-25)', () => {
  it('is off for settings saved before US-25 and for anything but true', () => {
    expect(withDefaultSettings({ backendUrl: 'http://127.0.0.1:8000' }).desktopSync).toBe(false);
    expect(withDefaultSettings(null).desktopSync).toBe(false);
    expect(withDefaultSettings({ desktopSync: 'yes' } as never).desktopSync).toBe(false);
    expect(withDefaultSettings({ desktopSync: true }).desktopSync).toBe(true);
  });
});
