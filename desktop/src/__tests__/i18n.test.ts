import { describe, expect, it } from 'vitest';
import { STRINGS } from '../i18n';

// AGENTS.md invariant 5: every interface string exists in VI, EN and FR. The type already
// requires the keys; this also catches empty strings and a string given where a function is
// expected (or the other way round).
describe('desktop strings', () => {
  const languages = ['vi', 'en', 'fr'] as const;
  const keys = Object.keys(STRINGS.vi) as (keyof (typeof STRINGS)['vi'])[];

  it.each(languages)('%s has every key, none empty', (lang) => {
    expect(Object.keys(STRINGS[lang]).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      const value = STRINGS[lang][key];
      expect(typeof value, `${lang}.${key}`).toBe(typeof STRINGS.vi[key]);
      if (value && typeof value === 'object') {
        // Nested labels (issue types): same keys as Vietnamese, none empty.
        expect(Object.keys(value).sort(), `${lang}.${key}`).toEqual(Object.keys(STRINGS.vi[key] as object).sort());
        for (const [sub, text] of Object.entries(value)) expect(String(text).trim().length, `${lang}.${key}.${sub}`).toBeGreaterThan(0);
        continue;
      }
      const text = typeof value === 'function' ? (value as (...a: unknown[]) => string)('x', 'y') : value;
      expect(String(text).trim().length, `${lang}.${key}`).toBeGreaterThan(0);
    }
  });
});
