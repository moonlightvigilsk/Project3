import { useEffect, useState, type KeyboardEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';
import type { UILanguage } from '@project3/core/types';
import { useApp } from '../app-context';
import { LANGUAGE_NAMES } from '../i18n';
import { DEFAULT_SETTINGS, type ThemePreference } from '../settings';
import { formatShortcut, shortcutFromEvent } from '../shortcuts';
import type { DesktopSync, SyncStatus } from '../sync/desktop-sync';

/** The global look-up shortcut as Rust registered it (src-tauri/src/shortcut.rs). */
interface ShortcutStatus {
  shortcut: string;
  registered: boolean;
  error: string | null;
}

const LANGUAGES: UILanguage[] = ['vi', 'en', 'fr'];
const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

/** Settings tab (US-21): interface language and theme, saved at once; shortcuts (US-22). */
export function SettingsTab() {
  const { t, settings, updateSettings, services } = useApp();
  const [failed, setFailed] = useState(false);
  const save = (patch: Parameters<typeof updateSettings>[0]) => {
    setFailed(false);
    updateSettings(patch).catch(() => setFailed(true));
  };
  const [lookupShortcut, setLookupShortcut] = useState<ShortcutStatus | null>(null);
  useEffect(() => {
    invoke<ShortcutStatus>('lookup_shortcut_status').then(setLookupShortcut, () => setLookupShortcut(null));
  }, []);
  const themeName: Record<ThemePreference, string> = { system: t.themeSystem, light: t.themeLight, dark: t.themeDark };

  return (
    <div className="space-y-8">
      <h2 className="font-serif text-xl font-bold">{t.settingsTitle}</h2>
      {failed && (
        <p role="alert" className="text-sm text-ink-700">
          {t.settingsSaveFailed}
        </p>
      )}

      <Choice
        legend={t.languageSelect}
        name="uiLanguage"
        options={LANGUAGES.map((lang) => ({ value: lang, label: LANGUAGE_NAMES[lang] }))}
        value={settings.uiLanguage}
        onChange={(uiLanguage) => save({ uiLanguage })}
      />
      <Choice
        legend={t.themeLabel}
        name="theme"
        options={THEMES.map((theme) => ({ value: theme, label: themeName[theme] }))}
        value={settings.theme}
        onChange={(theme) => save({ theme })}
      />

      <section>
        <h3 className="mb-2 text-sm font-semibold">{t.shortcutsTitle}</h3>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm text-ink-700">
          <dt>
            {/* One per tab of App.tsx (TABS). */}
            <Kbd>Ctrl+1…7</Kbd>
          </dt>
          <dd>{t.shortcutTabs}</dd>
          {lookupShortcut && <LookupShortcut status={lookupShortcut} onChange={setLookupShortcut} />}
        </dl>
      </section>

      {services.sync && <SyncSection sync={services.sync} />}

      <p className="text-xs text-ink-500">{t.dataLocation}</p>
    </div>
  );
}

/** Notebook sync with the extension through the bundled backend (US-25): what is happening. */
function SyncSection({ sync }: { sync: DesktopSync }) {
  const { t, settings } = useApp();
  const [status, setStatus] = useState<SyncStatus>(sync.status());
  useEffect(() => {
    setStatus(sync.status());
    return sync.subscribe(setStatus);
  }, [sync]);

  const lines: Array<{ text: string; detail?: string; alert?: boolean }> = [];
  const backend = status.backend;
  if (!backend || backend.state === 'starting') lines.push({ text: t.syncStarting });
  else if (backend.state === 'portTaken') lines.push({ text: t.syncPortTaken(backend.port), alert: true });
  else if (backend.state === 'failed') lines.push({ text: t.syncFailed, detail: backend.message, alert: true });
  else {
    if (!backend.bundled) lines.push({ text: t.syncExternalBackend });
    const last = status.last;
    if (!last) lines.push({ text: t.syncNeverSynced });
    else if (last.result.status === 'synced') {
      const time = new Date(last.at).toLocaleTimeString(settings.uiLanguage, { hour: '2-digit', minute: '2-digit' });
      lines.push({ text: t.syncDone(time, last.result.received) });
    } else if (last.result.status === 'offline') lines.push({ text: t.syncOffline, alert: true });
    else lines.push({ text: t.syncError, detail: last.result.message, alert: true });
  }

  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">{t.syncTitle}</h3>
      <div aria-live="polite" className="space-y-1 text-sm text-ink-700">
        {lines.map((line) => (
          <p key={line.text} role={line.alert ? 'alert' : undefined}>
            {line.text}
            {/* The technical reason (English), readable by keyboard and screen reader too. */}
            {line.detail && <span className="block text-xs text-ink-500">{line.detail}</span>}
          </p>
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-500">{t.syncHint}</p>
    </section>
  );
}

/**
 * The global look-up shortcut (US-22): what Rust registered, and a way to change it. "Change"
 * records the next key combination (Esc cancels); Rust registers it first, then it is saved.
 */
function LookupShortcut({ status, onChange }: { status: ShortcutStatus; onChange: (status: ShortcutStatus) => void }) {
  const { t, updateSettings } = useApp();
  const [recording, setRecording] = useState(false);
  // The reason Rust gave (technical, English) goes in a tooltip; the message says what to do.
  const [message, setMessage] = useState<{ text: string; detail?: string } | null>(null);

  const use = async (shortcut: string) => {
    setMessage(null);
    let next: ShortcutStatus;
    try {
      next = await invoke<ShortcutStatus>('set_lookup_shortcut', { shortcut });
    } catch (reason) {
      setMessage({ text: t.shortcutChangeFailed, detail: String(reason) });
      return;
    }
    onChange(next);
    await updateSettings({ lookupShortcut: shortcut }).catch(() => setMessage({ text: t.settingsSaveFailed }));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setRecording(false);
      return;
    }
    const capture = shortcutFromEvent(e);
    if (capture.kind === 'waiting') return;
    if (capture.kind === 'invalid') {
      setMessage({ text: t.shortcutRule });
      return;
    }
    setRecording(false);
    void use(capture.shortcut);
  };

  const button = 'rounded-md border border-stone-border px-2 py-0.5 text-xs font-medium text-ink-700 hover:bg-parchment-200 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent';
  return (
    <>
      <dt>
        <Kbd>{formatShortcut(status.shortcut)}</Kbd>
      </dt>
      <dd className="space-y-1">
        <span className="flex flex-wrap items-center gap-2">
          {t.shortcutLookup}
          <button
            type="button"
            id="lookup-shortcut-change"
            aria-pressed={recording}
            onClick={() => {
              setMessage(null);
              setRecording((r) => !r);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => setRecording(false)}
            className={button}
          >
            {recording ? t.shortcutRecording : t.shortcutChange}
          </button>
          <button
            type="button"
            disabled={status.shortcut === DEFAULT_SETTINGS.lookupShortcut && status.registered}
            onClick={() => void use(DEFAULT_SETTINGS.lookupShortcut)}
            className={button}
          >
            {t.shortcutReset}
          </button>
        </span>
        {recording && !message && <span className="block text-xs text-ink-500">{t.shortcutRule}</span>}
        {message && (
          <span role="alert" title={message.detail} className="block text-xs text-ink-700">
            {message.text}
          </span>
        )}
        {!status.registered && (
          <span role="alert" title={status.error ?? undefined} className="block text-xs text-ink-700">
            {t.shortcutNotRegistered}
          </span>
        )}
      </dd>
    </>
  );
}

function Kbd({ children }: { children: string }) {
  return <kbd className="rounded border border-stone-border bg-parchment-50 px-1.5 py-0.5 font-mono text-xs">{children}</kbd>;
}

/** Radio group: arrow keys move between the options (native behaviour). */
function Choice<V extends string>(props: {
  legend: string;
  name: string;
  options: { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{props.legend}</legend>
      <div className="inline-flex gap-1 rounded-lg border border-stone-border bg-parchment-50 p-1">
        {props.options.map((o) => (
          <label
            key={o.value}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
              props.value === o.value ? 'bg-ink-900 text-parchment-50' : 'text-ink-600 hover:bg-parchment-200'
            }`}
          >
            <input
              type="radio"
              name={props.name}
              value={o.value}
              checked={props.value === o.value}
              onChange={() => props.onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
