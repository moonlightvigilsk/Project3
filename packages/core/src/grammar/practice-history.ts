import { readKey, type KeyValueStore } from '../ports';
import { addAttempt, parseHistory, PRACTICE_HISTORY_KEY, type PracticeAttempt } from './practice';

/**
 * Practice history (US-19) in a KeyValueStore (storage.local in the extension). The
 * background adds attempts; the popup reads, watches and clears the list. Writes of one
 * instance are chained, so two quick attempts never overwrite each other.
 */
export class PracticeHistoryStore {
  private writes: Promise<void> = Promise.resolve();

  constructor(private readonly store: KeyValueStore) {}

  /** Newest first; anything malformed is dropped. */
  async list(): Promise<PracticeAttempt[]> {
    return parseHistory(await readKey(this.store, PRACTICE_HISTORY_KEY));
  }

  /** Adds `attempt` first (capped), after the writes already queued. Rejects when this write fails. */
  add(attempt: PracticeAttempt): Promise<void> {
    const write = this.writes.then(async () => {
      await this.store.set({ [PRACTICE_HISTORY_KEY]: addAttempt(await this.list(), attempt) });
    });
    this.writes = write.catch(() => undefined);
    return write;
  }

  clear(): Promise<void> {
    return this.store.remove([PRACTICE_HISTORY_KEY]);
  }

  /** Called with the new history whenever it changes (cleared: an empty list). */
  watch(callback: (history: PracticeAttempt[]) => void): () => void {
    return this.store.watch((changes) => {
      if (changes[PRACTICE_HISTORY_KEY]) callback(parseHistory(changes[PRACTICE_HISTORY_KEY].newValue));
    });
  }
}
