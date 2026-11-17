import { isOutdatedLookup, lookupWord, normalizeLookupQuery, type LookupCache, type LookupResponse } from '@project3/core/dictionary';
import type { HttpFetch } from '@project3/core/ports';

export type Lookup = (text: string) => Promise<LookupResponse>;

/**
 * Wiktionary lookup through the cache (same steps as the extension's background,
 * `lookupCached`): a cached answer is used unless an older parser built it; errors are not
 * cached (LookupCache), so a lookup that failed offline is tried again next time.
 */
export function createLookup(cache: LookupCache, fetchFn: HttpFetch): Lookup {
  return async (text) => {
    const query = normalizeLookupQuery(text);
    const cached = query ? await cache.get(query) : null;
    if (cached && !isOutdatedLookup(cached)) return cached;
    const response = await lookupWord(text, fetchFn);
    if (query) await cache.set(query, response);
    return response;
  };
}
