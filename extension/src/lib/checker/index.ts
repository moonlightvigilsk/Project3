import { ENABLE_AI } from '@/lib/config';
import { MockChecker, type GrammarChecker } from '@project3/core/checker';
import { AIChecker, type AICheckerOptions } from './ai-checker';

export * from './ai-checker';

export function getGrammarChecker(): GrammarChecker<AICheckerOptions> {
  if (ENABLE_AI) {
    return new AIChecker();
  }
  return new MockChecker();
}
