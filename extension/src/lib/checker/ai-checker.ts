import type { GrammarChecker, GrammarCheckerOptions } from '@project3/core/checker';
import type { GrammarCheckResult } from '@project3/core/types';
import { resolveSuggestions } from '@project3/core/suggestions';
import type { AIProvider } from '@/types';
import { checkGrammar } from '@/lib/ai/grammar-check';

/** Options of the AI checker: the core options plus the provider settings (US-20). */
export interface AICheckerOptions extends GrammarCheckerOptions {
  provider?: AIProvider;
  model?: string;
  apiKey?: string;
}

export class AIChecker implements GrammarChecker<AICheckerOptions> {
  async check(text: string, opts: AICheckerOptions): Promise<GrammarCheckResult> {
    if (!opts.provider || !opts.model || !opts.apiKey) {
      throw new Error('AI Provider, Model, and API Key are required for AIChecker.');
    }

    const result = await checkGrammar(text, {
      provider: opts.provider,
      model: opts.model,
      apiKey: opts.apiKey,
      language: opts.language,
    });

    // Resolve positions to ensure no suggestion is dropped just because of minor index mismatch
    result.suggestions = resolveSuggestions(text, result.suggestions);
    return result;
  }
}
