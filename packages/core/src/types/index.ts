// Domain types shared by the extension and the desktop app (US-20). Moved from
// extension/src/types/index.ts; app settings and UI types stay in each app.

export type UILanguage = 'vi' | 'en' | 'fr';

// --- Grammar check suggestions -------------------------------------------------

export type SuggestionType = 'grammar' | 'spelling' | 'style' | 'punctuation';

export interface GrammarSuggestion {
  id: string;
  original: string;
  replacement: string;
  explanation: string;
  type: SuggestionType;
  startIndex: number;
  endIndex: number;
}

export interface GrammarCheckResult {
  suggestions: GrammarSuggestion[];
  text: string;
  language: string;
  timestamp: number;
}

// --- Vocabulary notebook ---------------------------------------------------------

/** Learning state of a vocabulary entry (same values as the backend `vocabulary_items.status`). */
export type VocabStatus = 'new' | 'learning' | 'known';

/**
 * One word of the personal notebook (US-05). A single record serves both uses:
 * - `saved`: the word is in the learner's list (☆ on the lookup card),
 * - `ignoreSpelling`: spelling errors on it are not reported (old "personal dictionary").
 * An entry exists while at least one of the two is true.
 *
 * Field names follow backend/app/models/vocabulary.py (see `toBackendVocabulary`):
 * word ↔ surface_form, definitions ↔ definition, contextSentence ↔ context_sentence,
 * createdAt/updatedAt ↔ created_at/updated_at (epoch ms here, ISO there).
 */
export interface VocabEntry {
  /** Normalized lemma (NFC, trimmed, lowercase): one entry per word. */
  id: string;
  /** Form as met in the text ("mangeons"). */
  word: string;
  /** Dictionary form ("manger"); equals `word` when unknown. */
  lemma: string;
  pos: string | null;
  gender: 'm' | 'f' | 'mf' | null;
  ipa: string | null;
  definitions: string[];
  note: string;
  contextSentence: string | null;
  /** Page where the word was met. */
  sourceUrl: string | null;
  sourceTitle: string | null;
  status: VocabStatus;
  /** In the learner's word list (flashcards, export). Not in the AC field list: see above. */
  saved: boolean;
  ignoreSpelling: boolean;
  createdAt: number;
  updatedAt: number;
  reviewCount: number;
  /** US-10 flashcards (simplified SM-2): next review time, epoch ms (0 = due now). */
  dueAt: number;
  /** SM-2 ease factor (≥ 1.3, starts at 2.5). */
  ease: number;
  /** Current interval between reviews, in days (0 = not learned yet). */
  intervalDays: number;
}

// --- External dictionaries (US-03) -------------------------------------------------

/** External dictionaries the lookup card links to (US-03). */
export type DictionarySourceId = 'larousse' | 'lerobert' | 'cnrtl' | 'google' | 'wiktionary';

export interface DictionarySourcePref {
  id: DictionarySourceId;
  enabled: boolean;
}

/**
 * Default order. Wiktionary is off by default: the card's top bar already links to it.
 */
export const DEFAULT_SOURCE_PREFS: DictionarySourcePref[] = [
  { id: 'larousse', enabled: true },
  { id: 'lerobert', enabled: true },
  { id: 'cnrtl', enabled: true },
  { id: 'google', enabled: true },
  { id: 'wiktionary', enabled: false },
];

/**
 * Repairs stored preferences: anything but an array is ignored, unknown or duplicate ids
 * are dropped, and sources added by a newer version are appended with their defaults,
 * so every known source appears exactly once. Never throws.
 */
export function normalizeSourcePrefs(stored: unknown): DictionarySourcePref[] {
  const known = new Set<string>(DEFAULT_SOURCE_PREFS.map((p) => p.id));
  const out: DictionarySourcePref[] = [];
  const seen = new Set<string>();
  if (Array.isArray(stored)) {
    for (const item of stored) {
      if (!item || typeof item !== 'object') continue;
      const { id, enabled } = item as Partial<DictionarySourcePref>;
      if (typeof id !== 'string' || !known.has(id) || seen.has(id)) continue;
      seen.add(id);
      out.push({ id, enabled: enabled !== false });
    }
  }
  for (const def of DEFAULT_SOURCE_PREFS) {
    if (!seen.has(def.id)) out.push({ ...def });
  }
  return out;
}
