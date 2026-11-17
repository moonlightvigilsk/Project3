import { useState } from 'react';
import type { UILanguage } from '@project3/core/types';
import { useApp } from '../app-context';
import { LANGUAGE_NAMES } from '../i18n';
import type { ThemePreference } from '../settings';

const LANGUAGES: UILanguage[] = ['vi', 'en', 'fr'];
const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

/** Settings tab (US-21): interface language and theme, saved at once. */
export function SettingsTab() {
  const { t, settings, updateSettings } = useApp();
  const [failed, setFailed] = useState(false);
  const save = (patch: Parameters<typeof updateSettings>[0]) => {
    setFailed(false);
    updateSettings(patch).catch(() => setFailed(true));
  };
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
            <kbd className="rounded border border-stone-border bg-parchment-50 px-1.5 py-0.5 font-mono text-xs">Ctrl+1…4</kbd>
          </dt>
          <dd>{t.shortcutTabs}</dd>
        </dl>
      </section>

      <p className="text-xs text-ink-500">{t.dataLocation}</p>
    </div>
  );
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
