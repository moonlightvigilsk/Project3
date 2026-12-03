import { describe, expect, it } from 'vitest';
import { normalizeApiKey, resolveChatApiKey, withSavedApiKey } from '@/lib/ai/keys';

describe('API key helpers', () => {
  it('trims whitespace and returns null for missing or blank keys', () => {
    expect(normalizeApiKey('  sk-test  ')).toBe('sk-test');
    expect(normalizeApiKey(undefined)).toBe('');

    expect(resolveChatApiKey({}, 'google')).toBeNull();
    expect(resolveChatApiKey({ google: '   ' }, 'google')).toBeNull();
    expect(resolveChatApiKey({ google: ' AIza123 ' }, 'google')).toBe('AIza123');
  });

  it('stores trimmed keys and deletes the provider entry when cleared', () => {
    const withGoogle = withSavedApiKey({}, 'google', '  AIza123  ');
    expect(withGoogle).toEqual({ google: 'AIza123' });

    const withOpenAI = withSavedApiKey(withGoogle, 'openai', 'sk-456');
    expect(withOpenAI).toEqual({ google: 'AIza123', openai: 'sk-456' });

    const clearedGoogle = withSavedApiKey(withOpenAI, 'google', '   ');
    expect(clearedGoogle).toEqual({ openai: 'sk-456' });
    expect('google' in clearedGoogle).toBe(false);
  });
});
