import { useState, type ReactNode } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { DictionaryEntry, Gender, LookupResponse, LookupResult } from '@project3/core/dictionary';
import { vocabDraftFromLookup, vocabId } from '@project3/core/vocabulary';
import { useApp } from '../app-context';
import { useNotebook } from '../vocabulary/use-notebook';

/** Dictionary words, in French like the extension's card (lookup-ui.ts). */
const GENDER_LABEL: Record<Gender, string> = { m: 'masculin', f: 'féminin', mf: 'masculin et féminin' };
const MAX_SENSES = 6;

/**
 * The result of a lookup (US-21), shown by the Look up tab and the look-up popup (US-22):
 * the entry card, "not found", or an error with Retry. `compact`: no frame, less padding (popup).
 */
export function ResponseView(props: { response: LookupResponse; onRetry: () => void; onLookup: (word: string) => void; compact?: boolean }) {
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
  return <ResultCard result={response.result} onLookup={props.onLookup} compact={props.compact} />;
}

function ResultCard({ result, onLookup, compact }: { result: LookupResult; onLookup: (word: string) => void; compact?: boolean }) {
  const { t } = useApp();
  const [openFailed, setOpenFailed] = useState(false);
  const first = result.entries[0];
  const meta = [first?.pos, result.ipa ? `/${result.ipa}/` : null, first?.gender ? GENDER_LABEL[first.gender] : null].filter(Boolean);

  return (
    <article className={compact ? 'space-y-4' : 'space-y-5 rounded-xl border border-stone-border bg-parchment-50 p-6 shadow-sm'} aria-label={result.lemma}>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 lang="fr" className="font-serif text-2xl font-bold">{result.formOf ? result.word : result.lemma}</h2>
          {meta.length > 0 && <p className="mt-1 text-sm text-ink-500">{meta.join(' · ')}</p>}
        </div>
        <SaveButton result={result} />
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

      <footer className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpenFailed(false);
            openUrl(result.sourceUrl).catch(() => setOpenFailed(true));
          }}
          className="text-sm font-medium text-french-bordeaux hover:underline"
        >
          {t.lookupMore} ↗
        </button>
        {openFailed && (
          <span role="alert" className="text-xs text-ink-700">
            {t.lookupOpenFailed}
          </span>
        )}
      </footer>
    </article>
  );
}

/** ☆ / ★: saves the lemma to the notebook, or takes it out again (like the extension's card). */
function SaveButton({ result }: { result: LookupResult }) {
  const { t, services } = useApp();
  const notebook = useNotebook();
  const [failed, setFailed] = useState(false);
  const id = vocabId(result.lemma);
  const saved = !!notebook?.entries[id]?.saved;

  const toggle = () => {
    setFailed(false);
    const op = saved
      ? services.vocabulary.apply({ op: 'unsave', id })
      : services.vocabulary.apply({ op: 'save', draft: vocabDraftFromLookup(result, { url: null, title: null }) });
    op.catch(() => setFailed(true));
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={!notebook}
        aria-pressed={saved}
        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          saved ? 'border-transparent bg-note text-ink-900' : 'border-stone-border text-ink-700 hover:bg-parchment-200'
        }`}
      >
        <span aria-hidden="true" className={saved ? 'text-star' : ''}>
          {saved ? '★' : '☆'}
        </span>
        {saved ? t.vocabSaved : t.vocabSave}
      </button>
      {failed && (
        <span role="alert" className="text-xs text-ink-700">
          {t.vocabSaveFailed}
        </span>
      )}
    </div>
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
