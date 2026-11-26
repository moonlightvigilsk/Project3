import { describe, expect, it } from 'vitest';
import { forwardedShortcut, isDark, readerAvailability, readerUrl, shownMessage, SHOWN_MESSAGE, themeMessage, THEME_MESSAGE } from '../embed';

const key = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) => ({
  code,
  key: code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('reader embedding (US-26)', () => {
  it('readerUrl: relative page with the view and the theme the web app reads', () => {
    expect(readerUrl('reader', false)).toBe('reader/index.html?embed=1&view=reader&theme=light');
    expect(readerUrl('catalog', true)).toBe('reader/index.html?embed=1&view=catalog&theme=dark');
    const url = new URL(readerUrl('stats', true), 'http://tauri.localhost/index.html');
    expect(url.pathname).toBe('/reader/index.html');
    expect(url.searchParams.get('view')).toBe('stats');
  });

  it('isDark: light and dark as chosen, system follows Windows', () => {
    expect(isDark('dark', false)).toBe(true);
    expect(isDark('light', true)).toBe(false);
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
  });

  it('shownMessage: the message frontend/src/embed.ts accepts (the notebook reloads)', () => {
    expect(shownMessage()).toEqual({ type: 'tc:reader-shown' });
    expect(SHOWN_MESSAGE).toBe('tc:reader-shown');
  });

  it('themeMessage: the message frontend/src/embed.ts accepts', () => {
    expect(THEME_MESSAGE).toBe('tc:reader-theme');
    expect(themeMessage(true)).toEqual({ type: 'tc:reader-theme', dark: true });
  });

  it('readerAvailability: waits for the backend, then shows the app', () => {
    expect(readerAvailability(null)).toEqual({ state: 'waiting' });
    expect(readerAvailability(undefined)).toEqual({ state: 'waiting' });
    expect(readerAvailability({ state: 'starting' })).toEqual({ state: 'waiting' });
    expect(readerAvailability({ state: 'running', url: 'http://127.0.0.1:8000', bundled: true })).toEqual({ state: 'ready' });
    expect(readerAvailability({ state: 'running', url: 'http://127.0.0.1:8000', bundled: false })).toEqual({ state: 'ready' });
    expect(readerAvailability({ state: 'portTaken', port: 8000 })).toEqual({ state: 'portTaken', port: 8000 });
    expect(readerAvailability({ state: 'failed', message: 'timeout' })).toEqual({ state: 'failed', message: 'timeout' });
  });

  it('forwardedShortcut: passes Ctrl+digit on, nothing else', () => {
    expect(forwardedShortcut(key('Digit5', { ctrlKey: true }))).toMatchObject({ code: 'Digit5', ctrlKey: true, bubbles: true, cancelable: true });
    expect(forwardedShortcut(key('Numpad7', { ctrlKey: true }))).toMatchObject({ code: 'Numpad7', ctrlKey: true });
    expect(forwardedShortcut(key('Digit5'))).toBeNull();
    expect(forwardedShortcut(key('Digit5', { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(forwardedShortcut(key('KeyD', { ctrlKey: true }))).toBeNull();
    expect(forwardedShortcut(key('Escape'))).toBeNull();
  });
});
