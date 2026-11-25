import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AppContext, ShellContext, useApp, type AppServices, type AppState, type ShellActions } from './app-context';
import { strings, type Strings } from './i18n';
import { saveSettings, type DesktopSettings } from './settings';
import { openServices } from './services';
import { invoke } from '@tauri-apps/api/core';
import { desktopFetch } from './platform/http';
import { startDesktopSync, type BackendStatus, type DesktopSync } from './sync/desktop-sync';
import { tabShortcutIndex } from './shortcuts';
import { browserPrefsStorage, readStartupPrefs, rememberStartupPrefs } from './startup-prefs';
import { applyTheme } from './theme';
import { CheckTab } from './tabs/CheckTab';
import { LookupTab } from './tabs/LookupTab';
import { VocabularyTab } from './tabs/VocabularyTab';
import { SettingsTab } from './tabs/SettingsTab';
import { ReaderTab } from './tabs/ReaderTab';
import type { ReaderView } from './reader/embed';

/**
 * Main window (US-21): the sections as tabs. Ctrl+1…7 (shown in SettingsTab) or the arrow keys
 * switch between them. Reader, Grammar and Notebook are the reading web app (US-26).
 */
const TABS = ['check', 'lookup', 'vocabulary', 'reader', 'grammar', 'notebook', 'settings'] as const;
type TabId = (typeof TABS)[number];

const TAB_LABEL: Record<TabId, (t: Strings) => string> = {
  check: (t) => t.tabCheck,
  lookup: (t) => t.tabLookup,
  vocabulary: (t) => t.tabVocabulary,
  reader: (t) => t.tabReader,
  grammar: (t) => t.tabGrammar,
  notebook: (t) => t.tabNotebook,
  settings: (t) => t.tabSettings,
};

/** Tabs that show a view of the reading web app, full size. */
const READER_VIEWS: Partial<Record<TabId, ReaderView>> = { reader: 'reader', grammar: 'catalog', notebook: 'stats' };

export function App() {
  const [loaded, setLoaded] = useState<{ services: AppServices; settings: DesktopSettings } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openServices().then(setLoaded, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  // Notebook sync with the bundled backend (US-25): only this window runs it.
  const [sync, setSync] = useState<DesktopSync>();
  const services = loaded?.services;
  useEffect(() => {
    if (!services) return;
    const started = startDesktopSync({
      local: services.local,
      notebook: services.vocabulary,
      fetch: desktopFetch,
      backendStatus: () => invoke<BackendStatus>('backend_status'),
    });
    setSync(started);
    return () => started.stop();
  }, [services]);

  // Until local.json is open: the language and theme of the last run (start-up screen).
  const startup = useMemo(() => readStartupPrefs(browserPrefsStorage()), []);
  const settings = loaded?.settings ?? startup;
  useEffect(() => {
    applyTheme(settings.theme);
    document.documentElement.lang = settings.uiLanguage;
    if (loaded) rememberStartupPrefs(browserPrefsStorage(), settings);
  }, [loaded, settings]);

  const updateSettings = useCallback(
    // Rejects when local.json cannot be written: the Settings tab says so.
    async (patch: Partial<DesktopSettings>) => {
      if (!loaded) return;
      const next = await saveSettings(loaded.services.local, patch);
      setLoaded((prev) => (prev ? { ...prev, settings: next } : prev));
    },
    [loaded]
  );

  const state = useMemo<AppState | null>(
    () => (loaded ? { services: { ...loaded.services, sync }, settings, t: strings(settings.uiLanguage), updateSettings } : null),
    [loaded, sync, settings, updateSettings]
  );

  const t = strings(settings.uiLanguage);
  if (error) return <p className="p-8 text-sm text-ink-700">{t.loadFailed(error)}</p>;
  if (!state) return <p className="p-8 text-sm text-ink-500">{t.loading}</p>;
  return (
    <AppContext.Provider value={state}>
      <Shell />
    </AppContext.Provider>
  );
}

function Shell() {
  const { t } = useApp();
  const [active, setActive] = useState<TabId>('check');
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const [lookupRequest, setLookupRequest] = useState<{ word: string; seq: number }>();
  const actions = useMemo<ShellActions>(
    () => ({
      lookUp: (word) => {
        setActive('lookup');
        setLookupRequest((prev) => ({ word, seq: (prev?.seq ?? 0) + 1 }));
      },
    }),
    []
  );

  const select = useCallback((id: TabId, focus = false) => {
    setActive(id);
    if (focus) tabRefs.current[id]?.focus();
  }, []);

  // Ctrl+1…7 from anywhere in the window (also from inside the reader iframes: ReaderTab passes it on).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const index = tabShortcutIndex(e, TABS.length);
      if (index === null) return;
      e.preventDefault();
      select(TABS[index], true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [select]);

  // Arrow keys, Home and End inside the tab list (WAI-ARIA tabs pattern).
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.indexOf(active);
    const next =
      e.key === 'ArrowRight' ? (i + 1) % TABS.length
      : e.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? TABS.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    select(TABS[next], true);
  };

  return (
    <ShellContext.Provider value={actions}>
      {/* Fixed height: the tab content scrolls under the header, and the reader iframes fill it. */}
      <div className="h-screen bg-parchment-100 text-ink-900 font-sans flex flex-col">
        <header className="flex items-center gap-6 border-b border-stone-border bg-parchment-50 px-6 py-3">
          <h1 className="shrink-0 font-serif text-lg font-bold tracking-tight">{t.appName}</h1>
          <nav role="tablist" aria-label={t.tabsLabel} className="flex flex-wrap gap-1">
            {TABS.map((id) => (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                id={`tab-${id}`}
                role="tab"
                type="button"
                aria-selected={active === id}
                aria-controls={`panel-${id}`}
                tabIndex={active === id ? 0 : -1}
                onClick={() => select(id)}
                onKeyDown={onTabKey}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active === id ? 'bg-ink-900 text-parchment-50' : 'text-ink-600 hover:bg-parchment-200 hover:text-ink-900'
                }`}
              >
                {TAB_LABEL[id](t)}
              </button>
            ))}
          </nav>
        </header>
        <main className="min-h-0 flex-1 overflow-auto">
          {TABS.map((id) => {
            const view = READER_VIEWS[id];
            return (
              // Panels stay mounted so a tab keeps its state (text being checked, search, the reader…).
              <section key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={active !== id} className={view ? 'h-full' : 'mx-auto max-w-4xl px-6 py-8'}>
                {id === 'check' && <CheckTab />}
                {id === 'lookup' && <LookupTab request={lookupRequest} />}
                {id === 'vocabulary' && <VocabularyTab />}
                {view && <ReaderTab view={view} label={TAB_LABEL[id](t)} active={active === id} />}
                {id === 'settings' && <SettingsTab />}
              </section>
            );
          })}
        </main>
      </div>
    </ShellContext.Provider>
  );
}
