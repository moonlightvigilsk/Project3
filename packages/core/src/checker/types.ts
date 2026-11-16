import type { GrammarCheckResult } from '../types';

/**
 * Options every checker understands. A checker that needs more (the extension's AI checker:
 * provider, model, API key) declares its own options type extending this one, so core does
 * not know about AI providers (US-20).
 */
export interface GrammarCheckerOptions {
  language: string;
}

export interface GrammarChecker<Options extends GrammarCheckerOptions = GrammarCheckerOptions> {
  check(text: string, opts: Options): Promise<GrammarCheckResult>;
}
