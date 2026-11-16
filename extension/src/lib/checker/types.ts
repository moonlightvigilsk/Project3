import type { AIProvider } from '@/types';
import type { GrammarCheckResult } from '@project3/core/types';

export interface GrammarCheckerOptions {
  language: string;
  provider?: AIProvider;
  model?: string;
  apiKey?: string;
}

export interface GrammarChecker {
  check(text: string, opts: GrammarCheckerOptions): Promise<GrammarCheckResult>;
}
