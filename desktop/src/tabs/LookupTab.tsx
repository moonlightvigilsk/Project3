import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { DictionaryEntry, Gender, LookupResponse, LookupResult } from '@project3/core/dictionary';
import { useApp } from '../app-context';

/** Dictionary words, in French like the extension's card (lookup-ui.ts). */
const GENDER_LABEL: Record<Gender, string> = { m: 'masculin', f: 'féminin', mf: 'masculin et féminin' };
const MAX_SENSES = 6;

type View = { state: 'idle' } | { state: 'loading'; query: string } | { state: 'done'; query: string; response: LookupResponse };

/** Look-up tab (US-21): a word → its Wiktionary entry (lookups go through the cache in local.json). */
export function LookupTab() {
  const { t, services } = useApp();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>({ state: 'idle' });
  // Only the latest lookup may show its result (typing fast must not show an older word).
  const latest = useRef(0);

  const run = async (text: string) => {
    const word = text.trim();
    if (!word) return;
    const id = ++latest.current;
    setView({ state: 'loading', query: word });
    const response = await services.lookup(word).catch(
      (e: unknown): LookupResponse => ({ status: 'error', word, message: e instanceof Error ? e.message : String(e) })
    );
    if (id === latest.current) setView({ state: 'done', query: word, response });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void run(query);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-2" role="search">
        <label htmlFor="lookup-input" className="text-sm font-semibold">
          {t.lookupLabel}
        </label>
        <div className="flex gap-2">
          <input
            id="lookup-input"
            type="search"
            lang="fr"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.lookupPlaceholder}
            className="flex-1 rounded-lg border border-stone-border bg-parchment-50 px-3 py-2 text-base placeholder:text-ink-400 focus:border-french-bordeaux focus:outline-none"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            className="rounded-lg bg-ink-900 px-4 py-2 text-sm font-medium text-parchment-50 hover:bg-ink-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.lookupButton}
          </button>
        </div>
        <p className="text-xs text-ink-500">{t.lookupHint}</p>
      </form>

      <div aria-live="polite">
        {view.state === 'loading' && <p className="text-sm text-ink-500">{t.lookupLoading}</p>}
        {view.state === 'done' && <ResponseView response={view.response} onRetry={() => void run(view.query)} onLookup={(w) => (setQuery(w), void run(w))} />}
      </div>
    </div>
  );
}

function ResponseView(props: { response: LookupResponse; onRetry: () => void; onLookup: (word: string) => void }) {
  const { t } = useApp();
  const { response } = props;
  if (response.status === 'not_found') return <p className="text-sm text-ink-700">{t.lookupNotFound(response.word)}</p>;
  if (response.status === 'error') {
    return (
      <div className="flex items-center gap-3 text-sm text-ink-700">
        <span>{t.lookupError}</span>
        <button type="button" onClick={props.onRetry} className="font-medium text-french-bordeaux hover:underline">
          {t.lookupRetry}
        </button>
      </div>
    );
  }
  return <ResultCard result={response.result} onLookup={props.onLookup} />;
}

function ResultCard({ result, onLookup }: { result: LookupResult; onLookup: (word: string) => void }) {
  const { t } = useApp();
  const first = result.entries[0];
  const meta = [first?.pos, result.ipa ? `/${result.ipa}/` : null, first?.gender ? GENDER_LABEL[first.gender] : null].filter(Boolean);

  return (
    <article className="space-y-5 rounded-xl border border-stone-border bg-parchment-50 p-6 shadow-sm" aria-label={result.lemma}>
      <header>
        <h2 lang="fr" className="font-serif text-2xl font-bold">{result.formOf ? result.word : result.lemma}</h2>
        {meta.length > 0 && <p className="mt-1 text-sm text-ink-500">{meta.join(' · ')}</p>}
      </header>

      {result.formOf && (
        <p className="text-sm">
          <span>{t.lookupFormOf}</span>{' '}
          <button type="button" lang="fr" onClick={() => onLookup(result.formOf!.lemma)} className="font-semibold text-french-bordeaux hover:underline">
            {result.formOf.lemma}
          </button>
          <span lang="fr" className="block text-ink-500">{result.formOf.description}</span>
        </p>
      )}

      {result.entries.length > 0 && (
        <Section title={t.cardDefinition}>
          {result.entries.map((entry, i) => (
            <Entry key={`${entry.pos}-${i}`} entry={entry} showPos={i > 0} />
          ))}
        </Section>
      )}

      {result.etymology && (
        <Section title={t.cardEtymology}>
          <p lang="fr" className="text-sm text-ink-700">{result.etymology}</p>
        </Section>
      )}

      {result.english.length > 0 && (
        <Section title={t.cardTranslations}>
          {result.english.map((gloss, i) => (
            <p key={i} lang="en" className="text-sm text-ink-700">
              {gloss.pos.toLowerCase()} — {gloss.definitions.join('; ')}
            </p>
          ))}
        </Section>
      )}

      <footer>
        <button type="button" onClick={() => void openUrl(result.sourceUrl)} className="text-sm font-medium text-french-bordeaux hover:underline">
          {t.lookupMore} ↗
        </button>
      </footer>
    </article>
  );
}

function Entry({ entry, showPos }: { entry: DictionaryEntry; showPos: boolean }) {
  return (
    <div lang="fr" className="space-y-1">
      {showPos && <p className="pt-2 text-xs font-semibold text-ink-500">{[entry.pos, entry.gender ? GENDER_LABEL[entry.gender] : ''].filter(Boolean).join(' · ')}</p>}
      <ol className="list-decimal space-y-1.5 pl-5 text-sm">
        {entry.senses.slice(0, MAX_SENSES).map((sense, i) => (
          <li key={i}>
            {sense.definition}
            {sense.example && <span className="block italic text-ink-500">{sense.example}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-500">{title}</h3>
      {children}
    </section>
  );
}
