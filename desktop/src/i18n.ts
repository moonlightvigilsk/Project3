import type { UILanguage } from '@project3/core/types';

/**
 * Interface strings of the desktop app, in the three interface languages (AGENTS.md,
 * invariant 5). The extension's strings stay in extension/src/lib/i18n.ts; wording is kept
 * the same where both apps show the same thing.
 */
export interface Strings {
  appName: string;
  tabsLabel: string;
  tabCheck: string;
  tabLookup: string;
  tabVocabulary: string;
  tabSettings: string;
  loading: string;
  loadFailed: (message: string) => string;

  // Settings
  settingsTitle: string;
  languageSelect: string;
  themeLabel: string;
  themeSystem: string;
  themeLight: string;
  themeDark: string;
  shortcutsTitle: string;
  shortcutTabs: string;
  dataLocation: string;
}

export const LANGUAGE_NAMES: Record<UILanguage, string> = { vi: 'Tiếng Việt', en: 'English', fr: 'Français' };

export const STRINGS: Record<UILanguage, Strings> = {
  vi: {
    appName: 'TextChecker',
    tabsLabel: 'Các phần của ứng dụng',
    tabCheck: 'Kiểm tra văn bản',
    tabLookup: 'Tra từ',
    tabVocabulary: 'Sổ từ vựng',
    tabSettings: 'Cài đặt',
    loading: 'Đang tải…',
    loadFailed: (m) => `Không mở được dữ liệu của ứng dụng: ${m}`,

    settingsTitle: 'Cài đặt',
    languageSelect: 'Ngôn ngữ giao diện',
    themeLabel: 'Giao diện sáng / tối',
    themeSystem: 'Theo hệ thống',
    themeLight: 'Sáng',
    themeDark: 'Tối',
    shortcutsTitle: 'Phím tắt',
    shortcutTabs: 'Chuyển giữa các phần',
    dataLocation: 'Dữ liệu (sổ từ, cài đặt) lưu trên máy này, trong thư mục %APPDATA%\\com.textchecker.app.',
  },
  en: {
    appName: 'TextChecker',
    tabsLabel: 'App sections',
    tabCheck: 'Check text',
    tabLookup: 'Look up',
    tabVocabulary: 'Vocabulary',
    tabSettings: 'Settings',
    loading: 'Loading…',
    loadFailed: (m) => `Could not open the app data: ${m}`,

    settingsTitle: 'Settings',
    languageSelect: 'Interface Language',
    themeLabel: 'Theme',
    themeSystem: 'Match system',
    themeLight: 'Light',
    themeDark: 'Dark',
    shortcutsTitle: 'Keyboard shortcuts',
    shortcutTabs: 'Switch between sections',
    dataLocation: 'Your data (vocabulary, settings) stays on this computer, in %APPDATA%\\com.textchecker.app.',
  },
  fr: {
    appName: 'TextChecker',
    tabsLabel: "Sections de l'application",
    tabCheck: 'Vérifier un texte',
    tabLookup: 'Dictionnaire',
    tabVocabulary: 'Vocabulaire',
    tabSettings: 'Paramètres',
    loading: 'Chargement…',
    loadFailed: (m) => `Impossible d'ouvrir les données de l'application : ${m}`,

    settingsTitle: 'Paramètres',
    languageSelect: "Langue de l'interface",
    themeLabel: 'Thème',
    themeSystem: 'Comme le système',
    themeLight: 'Clair',
    themeDark: 'Sombre',
    shortcutsTitle: 'Raccourcis clavier',
    shortcutTabs: 'Passer d’une section à l’autre',
    dataLocation: 'Vos données (vocabulaire, paramètres) restent sur cet ordinateur, dans %APPDATA%\\com.textchecker.app.',
  },
};

export function strings(lang: UILanguage): Strings {
  return STRINGS[lang] ?? STRINGS.vi;
}
