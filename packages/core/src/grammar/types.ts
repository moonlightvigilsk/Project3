/**
 * Grammar structures found in a sentence (US-17). The analysis runs on the backend
 * (`POST /api/grammar/analyze`, spaCy matchers); see `backend.ts`.
 */

/** Part of the sentence that belongs to a structure, as offsets in `GrammarAnalysis.sentence`. */
export interface GrammarSpan {
  start: number;
  end: number;
  text: string;
}

export interface DetectedStructure {
  /** Rule id of the backend catalog (`futur_proche`, `passe_compose`...). */
  ruleId: string;
  name: string;
  /** CEFR level as written in the catalog ("A2", "A1-A2"), null when unknown. */
  level: string | null;
  /** Words of the sentence matched by the rule, in text order. */
  spans: GrammarSpan[];
}

export interface GrammarAnalysis {
  /** Sentence as sent to the backend (whitespace collapsed, trimmed). */
  sentence: string;
  /** In order of first appearance in the sentence. */
  structures: DetectedStructure[];
}

/** Reply of the background to `ANALYZE_GRAMMAR`. */
export type AnalyzeGrammarReply =
  | { status: 'ok'; analysis: GrammarAnalysis }
  /** Nothing answers at the backend URL (not started, wrong port, blocked). */
  | { status: 'unreachable'; backendUrl: string }
  /** The backend answered with an error, or with something that is not an analysis. */
  | { status: 'error'; backendUrl: string; httpStatus: number | null; message: string };

/** Reply of the background to `CHECK_BACKEND` (options "Test connection"). */
export type BackendCheckReply =
  | { status: 'ok'; rules: number }
  | { status: 'unreachable' }
  | { status: 'error'; httpStatus: number | null; message: string };

export const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8000';

/** Command to start the backend, shown when it cannot be reached. */
export const BACKEND_START_COMMAND = 'cd backend && uv run uvicorn app.main:app --port 8000';
