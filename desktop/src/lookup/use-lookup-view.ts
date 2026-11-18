import { useCallback, useRef, useState } from 'react';
import type { LookupResponse } from '@project3/core/dictionary';
import { useApp } from '../app-context';

export type LookupView =
  | { state: 'idle' }
  | { state: 'loading'; query: string }
  | { state: 'done'; query: string; response: LookupResponse };

/**
 * State of a look-up view (Look up tab, popup): `run` looks a word up; only the latest call
 * shows its result, so typing fast never shows an older word. `reset` goes back to idle.
 */
export function useLookupView() {
  const { services } = useApp();
  const [view, setView] = useState<LookupView>({ state: 'idle' });
  const latest = useRef(0);

  const run = useCallback(
    async (text: string) => {
      const word = text.trim();
      if (!word) return;
      const id = ++latest.current;
      setView({ state: 'loading', query: word });
      const response = await services.lookup(word).catch(
        (e: unknown): LookupResponse => ({ status: 'error', word, message: e instanceof Error ? e.message : String(e) })
      );
      if (id === latest.current) setView({ state: 'done', query: word, response });
    },
    [services]
  );

  const reset = useCallback(() => {
    latest.current++;
    setView({ state: 'idle' });
  }, []);

  return { view, run, reset };
}
