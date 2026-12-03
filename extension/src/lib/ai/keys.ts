import type { AIProvider, APIKeys } from '@/types';

/** Trims surrounding whitespace from a user-entered API key. */
export function normalizeApiKey(key?: string): string {
  return (key ?? '').trim();
}

/** Returns the trimmed API key for `provider`, or `null` when missing/blank. */
export function resolveChatApiKey(apiKeys: APIKeys, provider: AIProvider): string | null {
  const trimmed = normalizeApiKey(apiKeys[provider]);
  return trimmed.length > 0 ? trimmed : null;
}

/** Returns a new `APIKeys` map with `provider` updated (or removed when blank). */
export function withSavedApiKey(apiKeys: APIKeys, provider: AIProvider, rawKey: string): APIKeys {
  const next: APIKeys = { ...apiKeys };
  const trimmed = normalizeApiKey(rawKey);
  if (trimmed) {
    next[provider] = trimmed;
  } else {
    delete next[provider];
  }
  return next;
}
