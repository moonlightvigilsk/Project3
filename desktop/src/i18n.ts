import type { SuggestionType, UILanguage } from '@project3/core/types';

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
  // Reader, Grammar, Notebook: the reading web app (US-26)
  tabReader: string;
  tabGrammar: string;
  tabNotebook: string;
  readerStarting: string;
  readerPortTaken: (port: number) => string;
  readerFailed: string;
  readerVietnameseOnly: string;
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
  shortcutLookup: string;
  shortcutNotRegistered: string;
  shortcutChange: string;
  shortcutReset: string;
  shortcutRecording: string;
  shortcutRule: string;
  shortcutChangeFailed: string;
  popupClose: string;
  popupNoSelection: string;
  syncTitle: string;
  syncHint: string;
  syncStarting: string;
  syncNeverSynced: string;
  syncDone: (time: string, received: number) => string;
  syncOffline: string;
  syncError: string;
  syncExternalBackend: string;
  syncPortTaken: (port: number) => string;
  syncFailed: string;
  dataLocation: string;
  settingsSaveFailed: string;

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
  lookupOpenFailed: string;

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

  // Check text
  checkLabel: string;
  checkPlaceholder: string;
  checkButton: string;
  checkHint: string;
  checkChecking: string;
  checkFailed: string;
  checkNoIssues: string;
  checkBasicNotice: string;
  checkStale: string;
  checkIssues: (count: number) => string;
  checkIssueLabel: (original: string, replacement: string) => string;
  applyCorrection: string;
  applyAll: string;
  types: Record<SuggestionType, string>;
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
    tabReader: 'Đọc',
    tabGrammar: 'Ngữ pháp',
    tabNotebook: 'Sổ tay',
    readerStarting: 'Phần này cần backend đi kèm app. Đang khởi động… (thường mất khoảng 20 giây).',
    readerPortTaken: (port) => `Cổng ${port} đang bị ứng dụng khác dùng nên không chạy được backend: phần này chưa mở được. Đóng ứng dụng đó rồi mở lại TextChecker.`,
    readerFailed: 'Không chạy được backend đi kèm app nên phần này chưa mở được. Tắt rồi mở lại TextChecker; nếu vẫn lỗi, xem backend.log trong thư mục log của app.',
    readerVietnameseOnly: 'Phần này hiện chỉ có tiếng Việt.',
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
    shortcutLookup: 'Tra từ đang chọn ở mọi ứng dụng',
    shortcutNotRegistered: 'Chưa bật được phím tắt này: có thể ứng dụng khác đang dùng. Hãy đổi sang tổ hợp khác.',
    shortcutChange: 'Đổi phím',
    shortcutReset: 'Mặc định',
    shortcutRecording: 'Nhấn tổ hợp phím mới… (Esc để huỷ)',
    shortcutRule: 'Dùng Ctrl hoặc Alt kèm Shift, hoặc kèm một phím F1–F12. Ví dụ: Ctrl+Shift+D, Alt+F9.',
    shortcutChangeFailed: 'Không đổi được: có thể ứng dụng khác đang dùng tổ hợp này. Phím tắt cũ vẫn dùng được.',
    popupClose: 'Đóng (Esc)',
    popupNoSelection: 'Không lấy được chữ đang chọn. Gõ từ cần tra rồi nhấn Enter.',
    syncTitle: 'Đồng bộ sổ từ với extension',
    syncHint: 'Bật « Đồng bộ với app desktop » trong Cài đặt của extension để hai bên dùng chung sổ từ. Chỉ đồng bộ khi app này đang mở.',
    syncStarting: 'Đang khởi động backend… (thường mất khoảng 20 giây).',
    syncNeverSynced: 'Backend đang chạy, chưa đồng bộ lần nào.',
    syncDone: (time, n) => `Đồng bộ lần cuối lúc ${time}${n > 0 ? `, nhận ${n} thay đổi` : ''}.`,
    syncOffline: 'Không kết nối được backend ở 127.0.0.1:8000: lần đồng bộ cuối không chạy.',
    syncError: 'Lần đồng bộ cuối bị lỗi; app sẽ thử lại sau.',
    syncExternalBackend: 'Đang dùng backend đã chạy sẵn ở 127.0.0.1:8000 (không phải bản đi kèm app).',
    syncPortTaken: (port) => `Cổng ${port} đang bị ứng dụng khác dùng nên không chạy được backend: sổ từ không đồng bộ. Đóng ứng dụng đó rồi mở lại TextChecker.`,
    syncFailed: 'Không chạy được backend đi kèm app: sổ từ không đồng bộ.',
    dataLocation: 'Dữ liệu (sổ từ, cài đặt) lưu trên máy này, trong thư mục %APPDATA%\\com.textchecker.desktop.',
    settingsSaveFailed: 'Không lưu được cài đặt.',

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
    lookupOpenFailed: 'Không mở được trình duyệt.',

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

    checkLabel: 'Văn bản cần kiểm tra',
    checkPlaceholder: 'Dán hoặc gõ đoạn văn tiếng Pháp vào đây…',
    checkButton: 'Kiểm tra',
    checkHint: 'Ctrl+Enter để kiểm tra. Bấm vào chữ được gạch chân để xem cách sửa.',
    checkChecking: 'Đang kiểm tra…',
    checkFailed: 'Không kiểm tra được văn bản.',
    checkNoIssues: 'Không thấy lỗi nào.',
    checkBasicNotice: 'Bộ kiểm tra hiện chỉ nhận ra một số lỗi thường gặp (phần AI đang tắt).',
    checkStale: 'Văn bản đã thay đổi. Bấm « Kiểm tra » để kiểm lại.',
    checkIssues: (n) => `${n} chỗ cần sửa`,
    checkIssueLabel: (o, r) => `« ${o} » → « ${r} »`,
    applyCorrection: 'Áp dụng sửa lỗi',
    applyAll: 'Sửa tất cả',
    types: { spelling: 'Chính tả', grammar: 'Ngữ pháp', punctuation: 'Dấu câu', style: 'Văn phong' },
  },
  en: {
    appName: 'TextChecker',
    tabsLabel: 'App sections',
    tabCheck: 'Check text',
    tabLookup: 'Look up',
    tabVocabulary: 'Vocabulary',
    tabSettings: 'Settings',
    tabReader: 'Read',
    tabGrammar: 'Grammar',
    tabNotebook: 'Notebook',
    readerStarting: 'This section needs the backend bundled with the app. Starting… (usually about 20 seconds).',
    readerPortTaken: (port) => `Port ${port} is used by another program, so the backend cannot run: this section cannot open. Close that program, then restart TextChecker.`,
    readerFailed: 'The bundled backend could not start, so this section cannot open. Restart TextChecker; if it still fails, see backend.log in the app log folder.',
    readerVietnameseOnly: 'This section is only in Vietnamese for now.',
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
    shortcutLookup: 'Look up the selected word in any app',
    shortcutNotRegistered: 'This shortcut could not be turned on: another app may be using it. Choose another combination.',
    shortcutChange: 'Change',
    shortcutReset: 'Default',
    shortcutRecording: 'Press the new key combination… (Esc to cancel)',
    shortcutRule: 'Use Ctrl or Alt with Shift, or with a key from F1 to F12. For example: Ctrl+Shift+D, Alt+F9.',
    shortcutChangeFailed: 'Not changed: another app may be using this combination. The previous shortcut still works.',
    popupClose: 'Close (Esc)',
    popupNoSelection: 'Could not read the selected text. Type a word and press Enter.',
    syncTitle: 'Sync the notebook with the extension',
    syncHint: 'Turn on “Sync with the desktop app” in the extension’s settings to share one notebook. Sync only runs while this app is open.',
    syncStarting: 'Starting the backend… (usually about 20 seconds).',
    syncNeverSynced: 'The backend is running; no sync yet.',
    syncDone: (time, n) => `Last synced at ${time}${n > 0 ? `, ${n} change${n > 1 ? 's' : ''} received` : ''}.`,
    syncOffline: 'Could not reach the backend at 127.0.0.1:8000: the last sync did not run.',
    syncError: 'The last sync failed; the app will try again.',
    syncExternalBackend: 'Using a backend that was already running at 127.0.0.1:8000 (not the one bundled with the app).',
    syncPortTaken: (port) => `Port ${port} is used by another program, so the backend cannot run: the notebook is not synced. Close that program, then restart TextChecker.`,
    syncFailed: 'The bundled backend could not start: the notebook is not synced.',
    dataLocation: 'Your data (vocabulary, settings) stays on this computer, in %APPDATA%\\com.textchecker.desktop.',
    settingsSaveFailed: 'Could not save the settings.',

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
    lookupOpenFailed: 'Could not open the browser.',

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

    checkLabel: 'Text to check',
    checkPlaceholder: 'Paste or type French text here…',
    checkButton: 'Check',
    checkHint: 'Ctrl+Enter to check. Click an underlined word to see the fix.',
    checkChecking: 'Checking…',
    checkFailed: 'Could not check the text.',
    checkNoIssues: 'No issues found.',
    checkBasicNotice: 'The checker only knows a few common mistakes for now (AI is turned off).',
    checkStale: 'The text has changed. Click « Check » to check it again.',
    checkIssues: (n) => (n === 1 ? '1 issue' : `${n} issues`),
    checkIssueLabel: (o, r) => `« ${o} » → « ${r} »`,
    applyCorrection: 'Apply correction',
    applyAll: 'Fix all',
    types: { spelling: 'Spelling', grammar: 'Grammar', punctuation: 'Punctuation', style: 'Style' },
  },
  fr: {
    appName: 'TextChecker',
    tabsLabel: "Sections de l'application",
    tabCheck: 'Vérifier un texte',
    tabLookup: 'Dictionnaire',
    tabVocabulary: 'Vocabulaire',
    tabSettings: 'Paramètres',
    tabReader: 'Lecture',
    tabGrammar: 'Grammaire',
    tabNotebook: 'Carnet',
    readerStarting: 'Cette section a besoin du backend fourni avec l’application. Démarrage… (environ 20 secondes en général).',
    readerPortTaken: (port) => `Le port ${port} est utilisé par un autre programme, le backend ne peut pas démarrer : cette section ne peut pas s’ouvrir. Fermez ce programme puis relancez TextChecker.`,
    readerFailed: 'Le backend fourni avec l’application n’a pas pu démarrer, cette section ne peut pas s’ouvrir. Relancez TextChecker ; si l’erreur persiste, consultez backend.log dans le dossier de journaux de l’application.',
    readerVietnameseOnly: 'Cette section n’existe pour l’instant qu’en vietnamien.',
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
    shortcutLookup: 'Chercher le mot sélectionné dans n’importe quelle application',
    shortcutNotRegistered: 'Impossible d’activer ce raccourci : une autre application l’utilise peut-être. Choisissez une autre combinaison.',
    shortcutChange: 'Modifier',
    shortcutReset: 'Par défaut',
    shortcutRecording: 'Appuyez sur la nouvelle combinaison… (Échap pour annuler)',
    shortcutRule: 'Utilisez Ctrl ou Alt avec Maj, ou avec une touche de F1 à F12. Par exemple : Ctrl+Maj+D, Alt+F9.',
    shortcutChangeFailed: 'Non modifié : une autre application utilise peut-être cette combinaison. L’ancien raccourci fonctionne toujours.',
    popupClose: 'Fermer (Échap)',
    popupNoSelection: 'Impossible de lire le texte sélectionné. Tapez un mot puis appuyez sur Entrée.',
    syncTitle: 'Synchroniser le vocabulaire avec l’extension',
    syncHint: 'Activez « Synchroniser avec l’application de bureau » dans les paramètres de l’extension pour partager le même vocabulaire. La synchronisation n’a lieu que si cette application est ouverte.',
    syncStarting: 'Démarrage du backend… (environ 20 secondes en général).',
    syncNeverSynced: 'Le backend fonctionne ; aucune synchronisation pour l’instant.',
    syncDone: (time, n) => `Dernière synchronisation à ${time}${n > 0 ? `, ${n} modification${n > 1 ? 's' : ''} reçue${n > 1 ? 's' : ''}` : ''}.`,
    syncOffline: 'Impossible de joindre le backend sur 127.0.0.1:8000 : la dernière synchronisation n’a pas eu lieu.',
    syncError: 'La dernière synchronisation a échoué ; l’application réessaiera.',
    syncExternalBackend: 'Utilisation d’un backend déjà lancé sur 127.0.0.1:8000 (pas celui fourni avec l’application).',
    syncPortTaken: (port) => `Le port ${port} est utilisé par un autre programme, le backend ne peut pas démarrer : le vocabulaire n’est pas synchronisé. Fermez ce programme puis relancez TextChecker.`,
    syncFailed: 'Le backend fourni avec l’application n’a pas pu démarrer : le vocabulaire n’est pas synchronisé.',
    dataLocation: 'Vos données (vocabulaire, paramètres) restent sur cet ordinateur, dans %APPDATA%\\com.textchecker.desktop.',
    settingsSaveFailed: 'Impossible d’enregistrer les paramètres.',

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
    lookupOpenFailed: 'Impossible d’ouvrir le navigateur.',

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

    checkLabel: 'Texte à vérifier',
    checkPlaceholder: 'Collez ou tapez un texte en français…',
    checkButton: 'Vérifier',
    checkHint: 'Ctrl+Entrée pour vérifier. Cliquez sur un mot souligné pour voir la correction.',
    checkChecking: 'Vérification…',
    checkFailed: 'Impossible de vérifier le texte.',
    checkNoIssues: 'Aucune erreur trouvée.',
    checkBasicNotice: 'Pour l’instant, le correcteur ne connaît que quelques erreurs courantes (IA désactivée).',
    checkStale: 'Le texte a changé. Cliquez sur « Vérifier » pour le vérifier à nouveau.',
    checkIssues: (n) => (n === 1 ? '1 correction' : `${n} corrections`),
    checkIssueLabel: (o, r) => `« ${o} » → « ${r} »`,
    applyCorrection: 'Appliquer la correction',
    applyAll: 'Tout corriger',
    types: { spelling: 'Orthographe', grammar: 'Grammaire', punctuation: 'Ponctuation', style: 'Style' },
  },
};

export function strings(lang: UILanguage): Strings {
  return STRINGS[lang] ?? STRINGS.vi;
}
