import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '../../ports';
import {
  BOOKMARKS_KEY,
  bookmarkId,
  getBookmarks,
  isBookmarked,
  removeBookmark,
  toggleBookmark,
  watchBookmarks,
  type Bookmark,
} from '../bookmarks';

const card = { id: 'grammar:futur_proche', kind: 'grammar' as const, title: 'Futur proche', subtitle: 'aller + infinitif' };

describe('bookmarks', () => {
  it('builds ids from kind and trimmed, lowercased key', () => {
    expect(bookmarkId('resource', '  https://Example.com/A ')).toBe('resource:https://example.com/a');
  });

  it('reads nothing from an empty or malformed value', async () => {
    expect(await getBookmarks(createMemoryStore())).toEqual([]);
    expect(await getBookmarks(createMemoryStore({ [BOOKMARKS_KEY]: { not: 'a list' } }))).toEqual([]);
  });

  it('toggles: adds first with the time, then removes', async () => {
    const store = createMemoryStore({ bookmarks: [{ id: 'resource:x', kind: 'resource', title: 'x', createdAt: 1 }] });
    expect(await toggleBookmark(store, card, () => 42)).toBe(true);
    expect(store.data.bookmarks).toEqual([{ ...card, createdAt: 42 }, { id: 'resource:x', kind: 'resource', title: 'x', createdAt: 1 }]);
    expect(await isBookmarked(store, card.id)).toBe(true);
    expect(await toggleBookmark(store, card, () => 43)).toBe(false);
    expect(store.data.bookmarks).toEqual([{ id: 'resource:x', kind: 'resource', title: 'x', createdAt: 1 }]);
    expect(await isBookmarked(store, card.id)).toBe(false);
  });

  it('keeps at most 500, dropping the oldest', async () => {
    const old: Bookmark[] = Array.from({ length: 500 }, (_, i) => ({ id: `resource:${i}`, kind: 'resource', title: `${i}`, createdAt: i }));
    const store = createMemoryStore({ bookmarks: old });
    await toggleBookmark(store, card, () => 1000);
    const saved = store.data.bookmarks as Bookmark[];
    expect(saved).toHaveLength(500);
    expect(saved[0].id).toBe(card.id);
    expect(saved.at(-1)!.id).toBe('resource:498');
  });

  it('removes one bookmark', async () => {
    const store = createMemoryStore();
    await toggleBookmark(store, card, () => 1);
    await removeBookmark(store, card.id);
    expect(store.data.bookmarks).toEqual([]);
  });

  it('notifies changes of the bookmarks key only, until unwatched', async () => {
    const store = createMemoryStore();
    const seen: Bookmark[][] = [];
    const unwatch = watchBookmarks(store, (value) => seen.push(value));
    await store.set({ other: 1 });
    await toggleBookmark(store, card, () => 1);
    await store.remove([BOOKMARKS_KEY]);
    unwatch();
    await toggleBookmark(store, card, () => 2);
    expect(seen).toEqual([[{ ...card, createdAt: 1 }], []]);
  });
});
