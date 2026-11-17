import { useEffect, useState } from 'react';
import { VOCABULARY_KEY, type VocabularyState } from '@project3/core/vocabulary';
import { useApp } from '../app-context';

/**
 * The notebook, kept up to date: read once, then again after each write. `VocabularyStore`
 * rewrites the meta record (`vocabulary`) in every write, so watching that key is enough
 * (as the extension's client.ts does). `null` while loading.
 */
export function useNotebook(): VocabularyState | null {
  const { services } = useApp();
  const [state, setState] = useState<VocabularyState | null>(null);

  useEffect(() => {
    let alive = true;
    let latest = 0;
    const refresh = () => {
      const call = ++latest;
      void services.vocabulary.snapshot().then((next) => {
        if (alive && call === latest) setState(next); // drop out-of-order reads
      });
    };
    refresh();
    const stop = services.local.watch((changes) => {
      if (changes[VOCABULARY_KEY]) refresh();
    });
    return () => {
      alive = false;
      stop();
    };
  }, [services]);

  return state;
}
