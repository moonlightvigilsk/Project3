import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AppContext, ShellContext, useApp, type AppServices, type AppState, type ShellActions } from './app-context';
import { strings, type Strings } from './i18n';
import { MockChecker } from '@project3/core/checker';
import { LookupCache } from '@project3/core/dictionary';
import { createMemoryStore } from '@project3/core/ports';
import { VOCABULARY_KEY, VocabularyStore } from '@project3/core/vocabulary';
import { createLookup } from './lookup/service';
import { desktopFetch } from './platform/http';
import { openTauriStore, tauriChangeBus } from './platform/tauri-store';
import { loadSettings, saveSettings, type DesktopSettings } from './settings';
import { tabShortcutIndex } from './shortcuts';
import { browserPrefsStorage, readStartupPrefs, rememberStartupPrefs } from './startup-prefs';
import { applyTheme } from './theme';
import { CheckTab } from './tabs/CheckTab';
import { LookupTab } from './tabs/LookupTab';
import { VocabularyTab } from './tabs/VocabularyTab';
import { SettingsTab } from './tabs/SettingsTab';

/** Main window (US-21): four sections as tabs. Ctrl+1…4 or the arrow keys switch between them. */
const TABS = ['check', 'lookup', 'vocabulary', 'settings'] as const;
type TabId = (typeof TABS)[number];

const TAB_LABEL: Record<TabId, (t: Strings) => string> = {
  check: (t) => t.tabCheck,
  lookup: (t) => t.tabLookup,
  vocabulary: (t) => t.tabVocabulary,
  settings: (t) => t.tabSettings,
};

async function openServices(): Promise<{ services: AppServices; settings: DesktopSettings }> {
  // The popup window writes to the same file (US-22): its changes arrive through the bus.
  const local = await openTauriStore('local.json', tauriChangeBus());
  const lookup = createLookup(new LookupCache(local), desktopFetch);
  // No storage.sync on desktop: the old `dictionary` list (legacy) is always empty.
  const vocabulary = new VocabularyStore({ local, legacy: createMemoryStore() });
  // Registered before any view: the notebook drops its copy before views read it again.
  local.watch((changes) => {
    if (changes[VOCABULARY_KEY]) vocabulary.onStorageChanged(changes[VOCABULARY_KEY].newValue);
  });
  // AI is off (AGENTS.md, invariant 6): the offline rules of the core's MockChecker.
  const checker = new MockChecker();
  return { services: { local, lookup, vocabulary, checker }, settings: await loadSettings(local) };
}

export function App() {
  const [loaded, setLoaded] = useState<{ services: AppServices; settings: DesktopSettings } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    openServices().then(setLoaded, (e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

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
    () => (loaded ? { services: loaded.services, settings, t: strings(settings.uiLanguage), updateSettings } : null),
    [loaded, settings, updateSettings]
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

  // Ctrl+1…4 from anywhere in the window.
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
      <div className="min-h-screen bg-parchment-100 text-ink-900 font-sans flex flex-col">
        <header className="flex items-center gap-6 border-b border-stone-border bg-parchment-50 px-6 py-3">
          <h1 className="font-serif text-lg font-bold tracking-tight">{t.appName}</h1>
          <nav role="tablist" aria-label={t.tabsLabel} className="flex gap-1">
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
        <main className="flex-1 overflow-auto">
          {TABS.map((id) => (
            // Panels stay mounted so a tab keeps its state (text being checked, search…).
            <section key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} hidden={active !== id} className="mx-auto max-w-4xl px-6 py-8">
              {id === 'check' && <CheckTab />}
              {id === 'lookup' && <LookupTab request={lookupRequest} />}
              {id === 'vocabulary' && <VocabularyTab />}
              {id === 'settings' && <SettingsTab />}
            </section>
          ))}
        </main>
      </div>
    </ShellContext.Provider>
  );
}
