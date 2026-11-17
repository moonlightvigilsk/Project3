import { describe, expect, it } from 'vitest';
import { MockChecker } from '@project3/core/checker';
import type { GrammarSuggestion } from '@project3/core/types';
import { applyAll, applySuggestion, pieces, type Checked } from '../model';

const check = async (text: string): Promise<Checked> => {
  const result = await new MockChecker().check(text, { language: 'fr' });
  return { text, suggestions: result.suggestions };
};

const s = (id: string, startIndex: number, original: string, replacement: string): GrammarSuggestion => ({
  id,
  startIndex,
  endIndex: startIndex + original.length,
  original,
  replacement,
  explanation: '',
  type: 'grammar',
});

describe('check model', () => {
  it('cuts the text into plain runs and underlined runs', () => {
    const text = 'Je suis aller avec mon amis.';
    const parts = pieces(text, [s('b', 19, 'mon amis', 'mes amis'), s('a', 0, 'Je suis aller', 'Je suis allé')]);
    expect(parts.map((p) => [p.kind, p.text])).toEqual([
      ['issue', 'Je suis aller'],
      ['text', ' avec '],
      ['issue', 'mon amis'],
      ['text', '.'],
    ]);
    expect(parts.map((p) => p.text).join('')).toBe(text);
  });

  it('applies one suggestion and moves the ones after it', () => {
    const before: Checked = { text: 'Je suis aller avec mon amis.', suggestions: [s('a', 0, 'Je suis aller', 'Je suis allé'), s('b', 19, 'mon amis', 'mes amis')] };
    const after = applySuggestion(before, 'a');
    expect(after.text).toBe('Je suis allé avec mon amis.');
    expect(after.suggestions).toEqual([s('b', 18, 'mon amis', 'mes amis')]);
    expect(applySuggestion(after, 'b')).toEqual({ text: 'Je suis allé avec mes amis.', suggestions: [] });
  });

  it('ignores a suggestion whose text was changed meanwhile', () => {
    const stale: Checked = { text: 'Je suis allée.', suggestions: [s('a', 0, 'Je suis aller', 'Je suis allé')] };
    expect(applySuggestion(stale, 'a')).toBe(stale);
  });

  it('fixes everything the mock checker finds, keeping the capitals (US-12)', async () => {
    const checked = await check("Je suis aller au marché avec mon amis , c est beaucoup des légumes.");
    expect(checked.suggestions.length).toBeGreaterThanOrEqual(4);
    expect(applyAll(checked)).toEqual({ text: "Je suis allé au marché avec mes amis, c'est beaucoup de légumes.", suggestions: [] });
  });

  it('handles curly apostrophes and accented text around the fixes', async () => {
    const checked = await check('L’été, Tu as fais ça ?');
    const fixed = applyAll(checked);
    expect(fixed.text).toBe('L’été, Tu as fait ça ?');
  });
});
