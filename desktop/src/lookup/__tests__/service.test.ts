import { describe, expect, it } from 'vitest';
import { LookupCache } from '@project3/core/dictionary';
import { createMemoryStore, type HttpFetch, type HttpResponse } from '@project3/core/ports';
import { createLookup } from '../service';

const AMI_WIKITEXT = [
  '== {{langue|fr}} ==',
  '=== {{S|nom|fr}} ===',
  "'''ami''' {{pron|a.mi|fr}} {{m}}",
  '# Personne avec qui l’on est lié d’amitié.',
  "#* ''C’est un ami d’enfance.''",
].join('\n');

function response(status: number, body: unknown): HttpResponse {
  return { ok: status < 400, status, statusText: '', json: async () => body, text: async () => JSON.stringify(body) };
}

/** Fake Wiktionary: fr pages by title, no English glosses. Counts the requests. */
function fakeWiktionary(pages: Record<string, string>) {
  const urls: string[] = [];
  let offline = false;
  const fetchFn: HttpFetch = async (url) => {
    urls.push(url);
    if (offline) throw new TypeError('Failed to fetch');
    const u = new URL(url);
    if (u.hostname === 'fr.wiktionary.org') {
      const title = u.searchParams.get('page') ?? '';
      return title in pages
        ? response(200, { parse: { title, wikitext: pages[title] } })
        : response(200, { error: { code: 'missingtitle' } });
    }
    return response(404, {});
  };
  return { fetchFn, urls, goOffline: () => (offline = true), goOnline: () => (offline = false) };
}

describe('desktop lookup', () => {
  it('looks a word up on Wiktionary, then answers from the cache', async () => {
    const wiki = fakeWiktionary({ ami: AMI_WIKITEXT });
    const lookup = createLookup(new LookupCache(createMemoryStore()), wiki.fetchFn);

    const first = await lookup("l'ami,");
    expect(first.status).toBe('ok');
    if (first.status !== 'ok') return;
    expect(first.result).toMatchObject({ word: 'ami', lemma: 'ami', ipa: 'a.mi' });
    expect(first.result.entries[0]).toMatchObject({ pos: 'nom', gender: 'm' });

    const requests = wiki.urls.length;
    expect(await lookup('ami')).toEqual(first);
    expect(wiki.urls.length).toBe(requests);
  });

  it('caches "not found" but not network errors', async () => {
    const wiki = fakeWiktionary({ ami: AMI_WIKITEXT });
    const lookup = createLookup(new LookupCache(createMemoryStore()), wiki.fetchFn);

    expect((await lookup('xyzzy')).status).toBe('not_found');
    const requests = wiki.urls.length;
    await lookup('xyzzy');
    expect(wiki.urls.length).toBe(requests);

    wiki.goOffline();
    expect((await lookup('ami')).status).toBe('error');
    wiki.goOnline();
    expect((await lookup('ami')).status).toBe('ok');
  });

  it('does not call Wiktionary for an empty query', async () => {
    const wiki = fakeWiktionary({});
    const lookup = createLookup(new LookupCache(createMemoryStore()), wiki.fetchFn);
    expect((await lookup('  « » ')).status).toBe('not_found');
    expect(wiki.urls).toEqual([]);
  });
});
