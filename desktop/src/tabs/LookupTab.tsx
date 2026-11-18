import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../app-context';
import { ResponseView } from '../lookup/ResultView';
import { useLookupView } from '../lookup/use-lookup-view';

/**
 * Look-up tab (US-21): a word → its Wiktionary entry (lookups go through the cache in local.json),
 * saved to the notebook with one click. `request` comes from another tab ("Look up" in the notebook).
 */
export function LookupTab({ request }: { request?: { word: string; seq: number } }) {
  const { t } = useApp();
  const [query, setQuery] = useState('');
  const { view, run } = useLookupView();

  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!request) return;
    setQuery(request.word);
    void run(request.word);
    inputRef.current?.focus();
    // Only a new request (seq) runs a lookup, not a re-render.
  }, [request?.seq]);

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
            ref={inputRef}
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
