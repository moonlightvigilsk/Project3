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

  // Look up
  lookupLabel: string;
  lookupPlaceholder: string;
  lookupButton: string;
  lookupHint: string;
  lookupLoading: string;
  lookupNotFound: (word: string) => string;
  lookupError: string;
  lookupRetry: string;
  lookupFormOf: string;
  cardDefinition: string;
  cardEtymology: string;
  cardTranslations: string;
  lookupMore: string;

  // Vocabulary
  vocabSave: string;
  vocabSaved: string;
  vocabSaveFailed: string;
  vocabTitle: (count: number) => string;
  vocabSearchPlaceholder: string;
  vocabFilterLabel: string;
  vocabFilterAll: string;
  vocabStatusNew: string;
  vocabStatusLearning: string;
  vocabStatusKnown: string;
  vocabStatusLabel: (word: string) => string;
  vocabSortLabel: string;
  vocabSortRecent: string;
  vocabSortAlpha: string;
  vocabSortStatus: string;
  vocabEmpty: string;
  vocabEmptyDesc: string;
  vocabNoMatch: string;
  vocabLookUp: string;
  vocabRemove: (word: string) => string;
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

    lookupLabel: 'Từ cần tra',
    lookupPlaceholder: 'Nhập hoặc dán một từ tiếng Pháp…',
    lookupButton: 'Tra',
    lookupHint: 'Gõ một từ rồi nhấn Enter. Kết quả lấy từ Wiktionary và được nhớ trên máy.',
    lookupLoading: 'Đang tra từ…',
    lookupNotFound: (w) => `Không tìm thấy « ${w} » trong Wiktionary.`,
    lookupError: 'Không kết nối được tới Wiktionary.',
    lookupRetry: 'Thử lại',
    lookupFormOf: 'Dạng của',
    cardDefinition: 'Định nghĩa',
    cardEtymology: 'Từ nguyên',
    cardTranslations: 'Dịch',
    lookupMore: 'Xem đầy đủ trên Wiktionary',

    vocabSave: 'Lưu vào sổ từ vựng',
    vocabSaved: 'Đã lưu',
    vocabSaveFailed: 'Không lưu được vào sổ từ.',
    vocabTitle: (n) => `Sổ từ vựng (${n})`,
    vocabSearchPlaceholder: 'Tìm từ, nghĩa, ghi chú…',
    vocabFilterLabel: 'Lọc theo trạng thái',
    vocabFilterAll: 'Tất cả',
    vocabStatusNew: 'Mới',
    vocabStatusLearning: 'Đang học',
    vocabStatusKnown: 'Đã thuộc',
    vocabStatusLabel: (w) => `Trạng thái của « ${w} »`,
    vocabSortLabel: 'Sắp xếp',
    vocabSortRecent: 'Mới thêm',
    vocabSortAlpha: 'A → Z',
    vocabSortStatus: 'Theo trạng thái',
    vocabEmpty: 'Sổ từ còn trống',
    vocabEmptyDesc: 'Tra một từ ở tab Tra từ, rồi bấm « Lưu vào sổ từ vựng ».',
    vocabNoMatch: 'Không có từ nào khớp',
    vocabLookUp: 'Tra',
    vocabRemove: (w) => `Xoá « ${w} » khỏi sổ`,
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

    lookupLabel: 'Word to look up',
    lookupPlaceholder: 'Type or paste a French word…',
    lookupButton: 'Look up',
    lookupHint: 'Type a word and press Enter. Results come from Wiktionary and are kept on this computer.',
    lookupLoading: 'Looking up…',
    lookupNotFound: (w) => `No entry for « ${w} » on Wiktionary.`,
    lookupError: 'Could not reach Wiktionary.',
    lookupRetry: 'Retry',
    lookupFormOf: 'Form of',
    cardDefinition: 'Definition',
    cardEtymology: 'Etymology',
    cardTranslations: 'Translations',
    lookupMore: 'Full entry on Wiktionary',

    vocabSave: 'Save to vocabulary',
    vocabSaved: 'Saved',
    vocabSaveFailed: 'Could not save to the vocabulary.',
    vocabTitle: (n) => `Vocabulary (${n})`,
    vocabSearchPlaceholder: 'Search words, meanings, notes…',
    vocabFilterLabel: 'Filter by status',
    vocabFilterAll: 'All',
    vocabStatusNew: 'New',
    vocabStatusLearning: 'Learning',
    vocabStatusKnown: 'Known',
    vocabStatusLabel: (w) => `Status of « ${w} »`,
    vocabSortLabel: 'Sort',
    vocabSortRecent: 'Recently added',
    vocabSortAlpha: 'A → Z',
    vocabSortStatus: 'By status',
    vocabEmpty: 'Your notebook is empty',
    vocabEmptyDesc: 'Look a word up in the Look up tab, then click « Save to vocabulary ».',
    vocabNoMatch: 'No matching words',
    vocabLookUp: 'Look up',
    vocabRemove: (w) => `Remove « ${w} » from the vocabulary`,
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

    lookupLabel: 'Mot à chercher',
    lookupPlaceholder: 'Tapez ou collez un mot français…',
    lookupButton: 'Chercher',
    lookupHint: 'Tapez un mot puis Entrée. Les résultats viennent du Wiktionnaire et sont gardés sur cet ordinateur.',
    lookupLoading: 'Recherche…',
    lookupNotFound: (w) => `Aucune entrée pour « ${w} » dans le Wiktionnaire.`,
    lookupError: 'Impossible de joindre le Wiktionnaire.',
    lookupRetry: 'Réessayer',
    lookupFormOf: 'Forme de',
    cardDefinition: 'Définition',
    cardEtymology: 'Étymologie',
    cardTranslations: 'Traductions',
    lookupMore: 'Article complet sur le Wiktionnaire',

    vocabSave: 'Ajouter au vocabulaire',
    vocabSaved: 'Enregistré',
    vocabSaveFailed: "Impossible d'enregistrer dans le vocabulaire.",
    vocabTitle: (n) => `Vocabulaire (${n})`,
    vocabSearchPlaceholder: 'Chercher un mot, un sens, une note…',
    vocabFilterLabel: 'Filtrer par statut',
    vocabFilterAll: 'Tous',
    vocabStatusNew: 'Nouveau',
    vocabStatusLearning: 'En cours',
    vocabStatusKnown: 'Acquis',
    vocabStatusLabel: (w) => `Statut de « ${w} »`,
    vocabSortLabel: 'Trier',
    vocabSortRecent: 'Ajout récent',
    vocabSortAlpha: 'A → Z',
    vocabSortStatus: 'Par statut',
    vocabEmpty: 'Votre carnet est vide',
    vocabEmptyDesc: 'Cherchez un mot dans l’onglet Dictionnaire, puis cliquez sur « Ajouter au vocabulaire ».',
    vocabNoMatch: 'Aucun mot ne correspond',
    vocabLookUp: 'Chercher',
    vocabRemove: (w) => `Retirer « ${w} » du vocabulaire`,
  },
};

export function strings(lang: UILanguage): Strings {
  return STRINGS[lang] ?? STRINGS.vi;
}
