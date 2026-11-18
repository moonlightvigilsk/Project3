import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { AppContext, useApp, type AppServices, type AppState } from '../app-context';
import { strings } from '../i18n';
import { ResponseView } from '../lookup/ResultView';
import { useLookupView } from '../lookup/use-lookup-view';
import { openServices } from '../services';
import { parseSettings, saveSettings, SETTINGS_KEY, type DesktopSettings } from '../settings';
import { browserPrefsStorage, readStartupPrefs } from '../startup-prefs';
import { applyTheme } from '../theme';

/** What Rust sends with each use of the look-up shortcut (src-tauri/src/popup.rs). */
interface PopupRequest {
  seq: number;
  /** The selected text, cleaned; null when it could not be read. */
  text: string | null;
}

const LOOKUP_EVENT = 'popup:lookup';

const hide = () => void getCurrentWindow().hide();

/**
 * Look-up popup (US-22): shown next to the mouse pointer by the global shortcut, with the text
 * selected in another app. Same lookup, card and ☆ as the Look up tab; its own services over
 * the shared store (changes reach the main window through the change bus).
 */
export function PopupApp() {
  const [loaded, setLoaded] = useState<{ services: AppServices; settings: DesktopSettings } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openServices().then(setLoaded, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Language and theme follow the main window's Settings, even while the popup is open.
  const services = loaded?.services;
  useEffect(() => {
    if (!services) return;
    return services.local.watch((changes) => {
      const change = changes[SETTINGS_KEY];
      if (change) setLoaded((prev) => (prev ? { ...prev, settings: parseSettings(change.newValue) } : prev));
    });
  }, [services]);

  const startup = useMemo(() => readStartupPrefs(browserPrefsStorage()), []);
  const settings = loaded?.settings ?? startup;
  useEffect(() => {
    applyTheme(settings.theme);
    document.documentElement.lang = settings.uiLanguage;
  }, [settings]);

  const updateSettings = useCallback(
    async (patch: Partial<DesktopSettings>) => {
      if (!loaded) return;
      const next = await saveSettings(loaded.services.local, patch);
      setLoaded((prev) => (prev ? { ...prev, settings: next } : prev));
    },
    [loaded]
  );
  const state = useMemo<AppState | null>(
    () => (loaded ? { services: loaded.services, settings, t: strings(settings.uiLanguage), updateSettings } : null),
    [loaded, settings, updateSettings]
  );

  const t = strings(settings.uiLanguage);
  return (
    <div className="flex h-screen flex-col border border-stone-border bg-parchment-100 font-sans text-ink-900">
      <header data-tauri-drag-region className="flex items-center justify-between border-b border-stone-border bg-parchment-50 px-4 py-2">
        <span data-tauri-drag-region className="font-serif text-sm font-bold">
          {t.appName}
        </span>
        <button
          type="button"
          onClick={hide}
          aria-label={t.popupClose}
          title={t.popupClose}
          className="rounded-md px-2 py-0.5 text-ink-500 hover:bg-parchment-200 hover:text-ink-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          ✕
        </button>
      </header>
      {error && <p className="p-4 text-sm text-ink-700">{t.loadFailed(error)}</p>}
      {!error && !state && <p className="p-4 text-sm text-ink-500">{t.loading}</p>}
      {state && (
        <AppContext.Provider value={state}>
          <Popup />
        </AppContext.Provider>
      )}
    </div>
  );
}

function Popup() {
  const { t } = useApp();
  const [request, setRequest] = useState<PopupRequest | null>(null);
  const [query, setQuery] = useState('');
  const { view, run, reset } = useLookupView();
  const inputRef = useRef<HTMLInputElement>(null);

  // Requests: the one sent before this page was ready, then each new one.
  useEffect(() => {
    const take = (next: PopupRequest) => setRequest((cur) => (next.seq > 0 && (!cur || next.seq > cur.seq) ? next : cur));
    void invoke<PopupRequest>('popup_request').then(take);
    const stop = listen<PopupRequest>(LOOKUP_EVENT, (e) => take(e.payload));
    return () => void stop.then((unlisten) => unlisten());
  }, []);

  useEffect(() => {
    if (!request) return;
    setQuery(request.text ?? '');
    if (request.text) void run(request.text);
    else reset();
    // Ready to type another word (the text is selected: typing replaces it).
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [request, run, reset]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        hide();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void run(query);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form onSubmit={onSubmit} role="search" className="space-y-2 px-4 pt-3">
        <label htmlFor="popup-input" className="sr-only">
          {t.lookupLabel}
        </label>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            id="popup-input"
            type="search"
            lang="fr"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.lookupPlaceholder}
            className="min-w-0 flex-1 rounded-lg border border-stone-border bg-parchment-50 px-3 py-1.5 text-base placeholder:text-ink-400 focus:border-french-bordeaux focus:outline-none"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            className="rounded-lg bg-ink-900 px-3 py-1.5 text-sm font-medium text-parchment-50 hover:bg-ink-800 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.lookupButton}
          </button>
        </div>
        {request && !request.text && view.state === 'idle' && <p className="text-xs text-ink-500">{t.popupNoSelection}</p>}
      </form>
      <div aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {view.state === 'loading' && <p className="text-sm text-ink-500">{t.lookupLoading}</p>}
        {view.state === 'done' && (
          <ResponseView compact response={view.response} onRetry={() => void run(view.query)} onLookup={(w) => (setQuery(w), void run(w))} />
        )}
      </div>
    </div>
  );
}
