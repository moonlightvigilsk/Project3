import { useEffect, useMemo, useRef, useState } from 'react';
import type { VocabEntry, VocabStatus } from '@project3/core/types';
import {
  browseVocabulary,
  countByStatus,
  isVocabSort,
  savedEntries,
  VOCAB_STATUSES,
  type StatusFilter,
  type VocabSort,
} from '@project3/core/vocabulary';
import { useApp, useShell } from '../app-context';
import type { Strings } from '../i18n';
import { useNotebook } from '../vocabulary/use-notebook';

const FILTERS: StatusFilter[] = ['all', ...VOCAB_STATUSES];
const SORTS: VocabSort[] = ['recent', 'alpha', 'status'];

export function statusName(t: Strings, status: StatusFilter): string {
  return { all: t.vocabFilterAll, new: t.vocabStatusNew, learning: t.vocabStatusLearning, known: t.vocabStatusKnown }[status];
}

/** Vocabulary tab (US-21): the saved words, with search, status filter and sort (core `browse`). */
export function VocabularyTab() {
  const { t, services } = useApp();
  const { lookUp } = useShell();
  const notebook = useNotebook();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<VocabSort>('recent');
  const [error, setError] = useState<string | null>(null);
  // After a removal the pressed ✕ is gone: focus the ✕ of the row that takes its place, the
  // search field when no row matches, or the heading when the notebook is empty.
  const focusAfterRemove = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const saved = useMemo(() => (notebook ? savedEntries(notebook) : []), [notebook]);
  const counts = useMemo(() => countByStatus(saved), [saved]);
  const shown = useMemo(() => browseVocabulary(saved, { query, status, sort }), [saved, query, status, sort]);

  useEffect(() => {
    const index = focusAfterRemove.current;
    if (index === null) return;
    focusAfterRemove.current = null;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>('[data-remove]') ?? [];
    const target = buttons[Math.min(index, buttons.length - 1)] ?? (saved.length > 0 ? searchRef.current : headingRef.current);
    target?.focus();
  }, [shown, saved.length]);

  const run = (op: Promise<unknown>) => {
    setError(null);
    op.catch(() => {
      focusAfterRemove.current = null;
      setError(t.vocabSaveFailed);
    });
  };

  if (!notebook) return <p className="text-sm text-ink-500">{t.loading}</p>;

  return (
    <div className="space-y-5">
      <h2 ref={headingRef} tabIndex={-1} className="font-serif text-xl font-bold focus:outline-none">
        {t.vocabTitle(saved.length)}
      </h2>

      {saved.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-border p-8 text-center">
          <p className="font-medium">{t.vocabEmpty}</p>
          <p className="mt-1 text-sm text-ink-500">{t.vocabEmptyDesc}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.vocabSearchPlaceholder}
              aria-label={t.vocabSearchPlaceholder}
              className="min-w-56 flex-1 rounded-lg border border-stone-border bg-parchment-50 px-3 py-2 text-sm placeholder:text-ink-400 focus:border-french-bordeaux focus:outline-none"
            />
            <fieldset className="inline-flex gap-1 rounded-lg border border-stone-border bg-parchment-50 p-1">
              <legend className="sr-only">{t.vocabFilterLabel}</legend>
              {FILTERS.map((f) => (
                <label
                  key={f}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                    status === f ? 'bg-ink-900 text-parchment-50' : 'text-ink-600 hover:bg-parchment-200'
                  }`}
                >
                  <input type="radio" name="vocab-status" value={f} checked={status === f} onChange={() => setStatus(f)} className="sr-only" />
                  {statusName(t, f)} <span className="opacity-70">{counts[f]}</span>
                </label>
              ))}
            </fieldset>
            <label className="flex items-center gap-2 text-xs text-ink-600">
              {t.vocabSortLabel}
              <select
                value={sort}
                onChange={(e) => isVocabSort(e.target.value) && setSort(e.target.value)}
                className="rounded-md border border-stone-border bg-parchment-50 px-2 py-1 text-xs text-ink-900 focus:border-french-bordeaux focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {{ recent: t.vocabSortRecent, alpha: t.vocabSortAlpha, status: t.vocabSortStatus }[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <p role="alert" className="text-sm text-ink-700">
              {error}
            </p>
          )}

          {shown.length === 0 ? (
            <p className="text-sm text-ink-500">{t.vocabNoMatch}</p>
          ) : (
            <ul ref={listRef} className="divide-y divide-stone-border rounded-xl border border-stone-border bg-parchment-50">
              {shown.map((entry, index) => (
                <Row
                  key={entry.id}
                  entry={entry}
                  onLookUp={() => lookUp(entry.lemma)}
                  onStatus={(next) => run(services.vocabulary.apply({ op: 'update', id: entry.id, patch: { status: next } }))}
                  onRemove={() => {
                    focusAfterRemove.current = index;
                    run(services.vocabulary.apply({ op: 'unsave', id: entry.id }));
                  }}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Row(props: { entry: VocabEntry; onLookUp: () => void; onStatus: (status: VocabStatus) => void; onRemove: () => void }) {
  const { t } = useApp();
  const { entry } = props;
  const meta = [entry.pos, entry.ipa ? `/${entry.ipa}/` : null].filter(Boolean).join(' · ');
  return (
    <li className="flex items-start gap-4 px-4 py-3">
      <div lang="fr" className="min-w-0 flex-1">
        <p>
          <span className="font-serif text-base font-semibold">{entry.lemma}</span>
          {entry.word !== entry.lemma && <span className="ml-2 text-sm text-ink-500">{entry.word}</span>}
          {meta && <span className="ml-2 text-xs text-ink-500">{meta}</span>}
        </p>
        {entry.definitions[0] && <p className="mt-0.5 line-clamp-2 text-sm text-ink-700">{entry.definitions[0]}</p>}
      </div>
      <select
        value={entry.status}
        onChange={(e) => props.onStatus(e.target.value as VocabStatus)}
        aria-label={t.vocabStatusLabel(entry.lemma)}
        className="rounded-md border border-stone-border bg-parchment-50 px-2 py-1 text-xs focus:border-french-bordeaux focus:outline-none"
      >
        {VOCAB_STATUSES.map((s) => (
          <option key={s} value={s}>
            {statusName(t, s)}
          </option>
        ))}
      </select>
      <button type="button" onClick={props.onLookUp} className="text-xs font-medium text-french-bordeaux hover:underline">
        {t.vocabLookUp}
      </button>
      <button
        type="button"
        onClick={props.onRemove}
        data-remove
        aria-label={t.vocabRemove(entry.lemma)}
        title={t.vocabRemove(entry.lemma)}
        className="rounded px-1.5 text-ink-400 hover:bg-parchment-200 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        ✕
      </button>
    </li>
  );
}
