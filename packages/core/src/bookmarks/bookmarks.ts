import type { GrammarCard } from '../chat';
import { readKey, type Clock, type KeyValueStore } from '../ports';

/**
 * Starred items (☆ on the word card, the grammar card and its source link).
 * Kept in storage.local: grammar cards can exceed the 8KB/item limit of storage.sync.
 * Content scripts and extension pages read/write it directly.
 */
export type BookmarkKind = 'word' | 'grammar' | 'resource';

export interface Bookmark {
  /** `${kind}:${key}`, so the same word/card/URL is only saved once. */
  id: string;
  kind: BookmarkKind;
  title: string;
  subtitle?: string;
  url?: string;
  /** Full card for grammar bookmarks, so it can be reopened without the AI. */
  card?: GrammarCard;
  createdAt: number;
}

const KEY = 'bookmarks';
const MAX_BOOKMARKS = 500;

export const BOOKMARKS_KEY = KEY;

export function bookmarkId(kind: BookmarkKind, key: string): string {
  return `${kind}:${key.trim().toLowerCase()}`;
}

export async function getBookmarks(store: KeyValueStore): Promise<Bookmark[]> {
  const stored = await readKey(store, KEY);
  return Array.isArray(stored) ? (stored as Bookmark[]) : [];
}

export async function isBookmarked(store: KeyValueStore, id: string): Promise<boolean> {
  return (await getBookmarks(store)).some((b) => b.id === id);
}

/** Adds the bookmark, or removes it when it is already saved. Returns the new state. */
export async function toggleBookmark(store: KeyValueStore, bookmark: Omit<Bookmark, 'createdAt'>, now: Clock = Date.now): Promise<boolean> {
  const all = await getBookmarks(store);
  const exists = all.some((b) => b.id === bookmark.id);
  const next = exists
    ? all.filter((b) => b.id !== bookmark.id)
    : [{ ...bookmark, createdAt: now() }, ...all].slice(0, MAX_BOOKMARKS);
  await store.set({ [KEY]: next });
  return !exists;
}

export async function removeBookmark(store: KeyValueStore, id: string): Promise<void> {
  const all = await getBookmarks(store);
  await store.set({ [KEY]: all.filter((b) => b.id !== id) });
}

export function watchBookmarks(store: KeyValueStore, callback: (value: Bookmark[]) => void): () => void {
  return store.watch((changes) => {
    if (changes[KEY]) {
      const value = changes[KEY].newValue;
      callback(Array.isArray(value) ? (value as Bookmark[]) : []);
    }
  });
}
