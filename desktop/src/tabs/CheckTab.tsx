import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useApp } from '../app-context';
import { applyAll, applySuggestion, pieces, type Checked } from '../check/model';

type Status = 'idle' | 'checking' | 'failed';

/**
 * Check-text tab (US-21): paste French text, check it, see the issues underlined, apply
 * the fixes one by one or all at once. The checker is the core's offline MockChecker while
 * AI is off (AGENTS.md, invariant 6).
 */
export function CheckTab() {
  const { t, services } = useApp();
  const [text, setText] = useState('');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [selected, setSelected] = useState<string | null>(null);
  const latest = useRef(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Where the keyboard focus goes after a fix: the Apply button of the next issue, or the
  // text field when none is left (the button that was pressed is gone from the page).
  const focusAfterFix = useRef<{ index: number } | null>(null);

  const stale = checked !== null && checked.text !== text;

  const runCheck = async () => {
    if (!text.trim()) return;
    const id = ++latest.current;
    const snapshot = text;
    setStatus('checking');
    try {
      const result = await services.checker.check(snapshot, { language: 'fr' });
      if (id !== latest.current) return;
      setChecked({ text: snapshot, suggestions: result.suggestions });
      setSelected(null);
      setStatus('idle');
    } catch {
      if (id === latest.current) setStatus('failed');
    }
  };

  const update = (next: Checked, fixedIndex: number) => {
    setChecked(next);
    setText(next.text);
    setSelected(null);
    focusAfterFix.current = { index: fixedIndex };
  };

  useEffect(() => {
    const pending = focusAfterFix.current;
    if (!pending || !checked) return;
    focusAfterFix.current = null;
    const next = checked.suggestions[Math.min(pending.index, checked.suggestions.length - 1)];
    const button = next ? document.querySelector<HTMLButtonElement>(`[data-apply="${CSS.escape(next.id)}"]`) : null;
    (button ?? inputRef.current)?.focus();
  }, [checked]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      void runCheck();
    }
  };

  const select = (id: string) => {
    setSelected(id);
    document.getElementById(`issue-${id}`)?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="check-input" className="text-sm font-semibold">
          {t.checkLabel}
        </label>
        <textarea
          ref={inputRef}
          id="check-input"
          lang="fr"
          rows={8}
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={t.checkPlaceholder}
          className="w-full resize-y rounded-lg border border-stone-border bg-parchment-50 px-3 py-2 text-base leading-relaxed placeholder:text-ink-400 focus:border-french-bordeaux focus:outline-none"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void runCheck()}
            disabled={!text.trim() || status === 'checking'}
            className="rounded-lg bg-ink-900 px-4 py-2 text-sm font-medium text-parchment-50 hover:bg-ink-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {status === 'checking' ? t.checkChecking : t.checkButton}
          </button>
          <span className="text-xs text-ink-500">{t.checkHint}</span>
        </div>
      </div>

      <div aria-live="polite" className="space-y-4">
        {status === 'failed' && <p className="text-sm text-ink-700">{t.checkFailed}</p>}
        {checked && stale && <p className="text-sm text-ink-500">{t.checkStale}</p>}
        {checked && !stale && (
          <>
            <p className="text-xs text-ink-500">{t.checkBasicNotice}</p>
            {checked.suggestions.length === 0 ? (
              <p className="text-sm font-medium">{t.checkNoIssues}</p>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">{t.checkIssues(checked.suggestions.length)}</h2>
                  <button
                    type="button"
                    onClick={() => update(applyAll(checked), 0)}
                    className="rounded-lg border border-stone-border px-3 py-1.5 text-sm font-medium hover:bg-parchment-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {t.applyAll}
                  </button>
                </div>

                <p lang="fr" className="whitespace-pre-wrap rounded-xl border border-stone-border bg-parchment-50 p-4 text-base leading-loose">
                  {pieces(checked.text, checked.suggestions).map((piece, i) =>
                    piece.kind === 'text' ? (
                      <span key={i}>{piece.text}</span>
                    ) : (
                      <button
                        key={piece.suggestion.id}
                        type="button"
                        data-issue={piece.suggestion.id}
                        onClick={() => select(piece.suggestion.id)}
                        aria-label={t.checkIssueLabel(piece.suggestion.original, piece.suggestion.replacement)}
                        className={`rounded-sm underline decoration-accent decoration-wavy decoration-2 underline-offset-4 hover:bg-info focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          selected === piece.suggestion.id ? 'bg-info' : ''
                        }`}
                      >
                        {piece.text}
                      </button>
                    )
                  )}
                </p>

                <ul className="space-y-2">
                  {checked.suggestions.map((s, index) => (
                    <li
                      key={s.id}
                      id={`issue-${s.id}`}
                      tabIndex={-1}
                      className={`flex items-start gap-4 rounded-xl border bg-parchment-50 p-4 focus:outline-none ${
                        selected === s.id ? 'border-accent' : 'border-stone-border'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t.types[s.type]}</p>
                        <p lang="fr" className="text-sm">
                          <span className="text-ink-500 line-through">{s.original}</span> → <span className="font-semibold">{s.replacement}</span>
                        </p>
                        {s.explanation && <p className="text-sm text-ink-700">{s.explanation}</p>}
                      </div>
                      <button
                        type="button"
                        data-apply={s.id}
                        onClick={() => update(applySuggestion(checked, s.id), index)}
                        className="shrink-0 rounded-lg bg-ink-900 px-3 py-1.5 text-xs font-medium text-parchment-50 hover:bg-ink-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        {t.applyCorrection}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
