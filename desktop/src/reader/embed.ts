import type { ThemePreference } from '../settings';
import type { BackendStatus } from '../sync/desktop-sync';
import { tabShortcutIndex } from '../shortcuts';

/**
 * The reading web app (frontend/) inside the main window (US-26). scripts/build-reader.mjs builds
 * it into public/reader/, served by the app itself, so the iframes are same-origin with the
 * window. The query and the theme message are read by frontend/src/embed.ts: keep both in step.
 */
export type ReaderView = 'reader' | 'catalog' | 'stats';

/** Theme message to the iframe: `{ type, dark }` (THEME_MESSAGE in frontend/src/embed.ts). */
export const THEME_MESSAGE = 'tc:reader-theme';

/** Page of one view, relative to the main window's index.html. */
export function readerUrl(view: ReaderView, dark: boolean): string {
  const params = new URLSearchParams({ embed: '1', view, theme: dark ? 'dark' : 'light' });
  return `reader/index.html?${params.toString()}`;
}

/** The web app only knows light and dark: "system" follows Windows. */
export function isDark(theme: ThemePreference, systemDark: boolean): boolean {
  return theme === 'dark' || (theme === 'system' && systemDark);
}

export function themeMessage(dark: boolean): { type: typeof THEME_MESSAGE; dark: boolean } {
  return { type: THEME_MESSAGE, dark };
}

/**
 * Sent when a tab is shown again (SHOWN_MESSAGE in frontend/src/embed.ts): the notebook reloads,
 * as the web app does on each change of view (the iframe itself stays).
 */
export const SHOWN_MESSAGE = 'tc:reader-shown';

export function shownMessage(): { type: typeof SHOWN_MESSAGE } {
  return { type: SHOWN_MESSAGE };
}

/**
 * What a reader tab can show. The web app needs the bundled backend for everything (documents,
 * grammar catalog, practice), and backend.exe takes 15–20 s to answer: until then the tab waits
 * instead of loading the app into errors. `failed` is final except after the start timeout
 * (the backend may still answer later: the sync's status poll then reports it running).
 */
export type ReaderAvailability =
  | { state: 'waiting' }
  | { state: 'ready' }
  | { state: 'portTaken'; port: number }
  | { state: 'failed'; message: string };

export function readerAvailability(backend: BackendStatus | null | undefined): ReaderAvailability {
  if (!backend || backend.state === 'starting') return { state: 'waiting' };
  if (backend.state === 'running') return { state: 'ready' };
  if (backend.state === 'portTaken') return { state: 'portTaken', port: backend.port };
  return { state: 'failed', message: backend.message };
}

type KeyInfo = Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

/**
 * Keys pressed inside an iframe do not reach the main window's listener. Ctrl+1…9 there is
 * passed on (re-sent to the main window), so switching tabs works from inside the reader too.
 * Returns the event to re-send, or null for any other key.
 */
export function forwardedShortcut(e: KeyInfo): KeyboardEventInit | null {
  if (tabShortcutIndex(e, 9) === null) return null;
  const { code, key, ctrlKey, altKey, shiftKey, metaKey } = e;
  return { code, key, ctrlKey, altKey, shiftKey, metaKey, bubbles: true, cancelable: true };
}
