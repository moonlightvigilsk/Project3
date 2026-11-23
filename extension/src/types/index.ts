import {
  DEFAULT_SOURCE_PREFS,
  normalizeSourcePrefs,
  type DictionarySourcePref,
  type GrammarCheckResult,
  type UILanguage,
} from '@project3/core/types';

// App settings and UI types of the extension. Domain types (VocabEntry, GrammarSuggestion,
// UILanguage, dictionary source preferences...) live in @project3/core/types (US-20).

export type AIProvider = 'google' | 'openai' | 'anthropic';

export type CheckMode = 'realtime' | 'ondemand';

/** How the selection lookup is triggered: show a button, open the card at once, or only while Alt is held. */
export type SelectionLookupTrigger = 'button' | 'instant' | 'alt';

export interface SelectionLookupSettings {
  enabled: boolean;
  trigger: SelectionLookupTrigger;
  /** External dictionary buttons on the card, in display order. */
  sources: DictionarySourcePref[];
}

export interface APIKeys {
  google?: string;
  openai?: string;
  anthropic?: string;
}

/** Colour theme of the extension UI (US-15). "system" follows the OS / browser setting. */
export type ThemePreference = 'system' | 'light' | 'dark';

export interface Settings {
  provider: AIProvider;
  model: string;
  customModel?: string;
  checkMode: CheckMode;
  language: string;
  uiLanguage?: UILanguage;
  enabled: boolean;
  realtimeDelay: number;
  selectionLookup: SelectionLookupSettings;
  /** US-09: highlight saved words (not yet known) on pages. Off by default. */
  vocabHighlight: boolean;
  /** US-10: number of words due for review on the toolbar icon. On by default. */
  reviewBadge: boolean;
  /** US-15: light / dark UI. Follows the system by default. */
  theme: ThemePreference;
  /** US-17: base URL of the grammar backend (`backend/`, FastAPI), without `/api`. */
  backendUrl: string;
  /**
   * US-25: sync the notebook with the desktop app, through its bundled backend at `backendUrl`
   * (src/lib/vocabulary/sync.ts). Off by default: nothing is sent until the user turns it on.
   */
  desktopSync: boolean;
}

export interface TextFieldInfo {
  id: string;
  element: HTMLElement;
  text: string;
  rect: DOMRect;
}

export interface CacheEntry {
  text: string;
  result: GrammarCheckResult;
  timestamp: number;
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'google',
  model: 'gemini-2.5-flash',
  checkMode: 'realtime',
  language: 'auto',
  uiLanguage: 'vi',
  enabled: true,
  realtimeDelay: 500,
  selectionLookup: {
    enabled: true,
    trigger: 'button',
    sources: DEFAULT_SOURCE_PREFS,
  },
  vocabHighlight: false,
  reviewBadge: true,
  theme: 'system',
  backendUrl: 'http://127.0.0.1:8000',
  desktopSync: false,
};

/** Fill in fields missing from settings saved by an older version of the extension. */
export function withDefaultSettings(stored: Partial<Settings> | null | undefined): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...(stored ?? {}),
    selectionLookup: {
      ...DEFAULT_SETTINGS.selectionLookup,
      ...(stored?.selectionLookup ?? {}),
      sources: normalizeSourcePrefs(stored?.selectionLookup?.sources),
    },
    vocabHighlight: stored?.vocabHighlight === true,
    desktopSync: stored?.desktopSync === true,
    reviewBadge: stored?.reviewBadge !== false,
    theme: stored?.theme === 'light' || stored?.theme === 'dark' ? stored.theme : 'system',
    backendUrl:
      typeof stored?.backendUrl === 'string' && stored.backendUrl.trim() ? stored.backendUrl.trim() : DEFAULT_SETTINGS.backendUrl,
  };
}

export const AVAILABLE_MODELS: Record<AIProvider, { id: string; name: string }[]> = {
  google: [
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash (Recommended)' },
    { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite (Fastest)' },
    { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
    { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
  ],
  openai: [
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini (Recommended)' },
    { id: 'gpt-4o', name: 'GPT-4o' },
    { id: 'gpt-4.1-mini', name: 'GPT-4.1 Mini' },
    { id: 'o1-mini', name: 'o1 Mini (Reasoning)' },
  ],
  anthropic: [
    { id: 'claude-3-5-haiku-latest', name: 'Claude 3.5 Haiku (Recommended)' },
    { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4' },
    { id: 'claude-3-5-sonnet-latest', name: 'Claude 3.5 Sonnet' },
    { id: 'claude-opus-4-20250514', name: 'Claude Opus 4' },
  ],
};

export const SUPPORTED_LANGUAGES = [
  { code: 'auto', name: 'Auto-detect' },
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'French (Français)' },
  { code: 'vi', name: 'Vietnamese (Tiếng Việt)' },
  { code: 'de', name: 'German (Deutsch)' },
  { code: 'es', name: 'Spanish (Español)' },
  { code: 'it', name: 'Italian (Italiano)' },
  { code: 'pt', name: 'Portuguese (Português)' },
  { code: 'nl', name: 'Dutch (Nederlands)' },
  { code: 'pl', name: 'Polish (Polski)' },
  { code: 'ru', name: 'Russian (Русский)' },
  { code: 'ja', name: 'Japanese (日本語)' },
  { code: 'zh', name: 'Chinese (中文)' },
];

export type MessageType =
  | 'CHECK_GRAMMAR'
  | 'GRAMMAR_RESULT'
  | 'GET_SETTINGS'
  | 'SETTINGS_UPDATED'
  | 'APPLY_SUGGESTION'
  | 'TOGGLE_EXTENSION';

export interface Message<T = unknown> {
  type: MessageType;
  payload?: T;
}
