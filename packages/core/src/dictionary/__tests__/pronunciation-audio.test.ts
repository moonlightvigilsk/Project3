import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { comparableIpa, extractFrenchSection, extractPronunciationAudio, parseFrenchWikitext } from '../wikitext';
import { commonsFileUrl } from '../wiktionary';

// Pronunciation recordings in the wikitext (US-04). Moved from the extension's
// selection/__tests__/pronunciation.test.ts in US-20; the speech tests stay there.
const fixture = (name: string) =>
  fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8');

describe('extractPronunciationAudio', () => {
  it('prefers a speaker from France', () => {
    expect(parseFrenchWikitext(fixture('alle.wikitext'))?.audio).toEqual({
      file: 'LL-Q150 (fra)-Pamputt-allé.wav',
      region: 'France (Brétigny-sur-Orge)',
    });
    // Region given before lang= ({{écouter|France||lang=fr|audio=...}}).
    expect(parseFrenchWikitext(fixture('Maison_capital.wikitext'))?.audio).toEqual({
      file: 'LL-Q150 (fra)-Adélaïde Calais WMFr-Maison.wav',
      region: 'France',
    });
    expect(parseFrenchWikitext(fixture('belle.wikitext'))?.audio?.region).toBe('France (Lyon)');
  });

  // Real fr.wiktionary pages (French section only) where the first French-region
  // recording is of another phrase or another pronunciation.
  it('skips recordings of another phrase (titre=)', () => {
    const est = parseFrenchWikitext(fixture('est.wikitext'));
    expect(est?.ipa).toBe('ɛst');
    expect(est?.audio?.file).not.toBe('Fr-est.ogg'); // "à l'est"
    expect(est?.audio?.file).toMatch(/-est\.wav$/);
    expect(est?.audio?.region).toMatch(/^France \(/);

    const plus = parseFrenchWikitext(fixture('plus.wikitext'));
    expect(plus?.audio?.file).not.toBe('Fr-plus.ogg'); // "en plus"
    // /ply/ is shown: the /plys/ recordings are skipped, the /ply/ one wins over unknown IPA.
    expect(plus?.ipa).toBe('ply');
    expect(plus?.audio?.file).toBe('LL-Q150 (fra)-DenisdeShawi-plus.wav');
  });

  it('skips recordings of another pronunciation and prefers a matching IPA', () => {
    const fils = parseFrenchWikitext(fixture('fils.wikitext'));
    expect(fils?.ipa).toBe('fis');
    // Not "fils (pluriel de fil)" /fil/; the /fis/ recording from France.
    expect(fils?.audio).toEqual({ file: 'Fr-fils.ogg', region: 'France' });
  });

  it('cleans wiki comments and templates out of the region', () => {
    expect(
      extractPronunciationAudio('* {{écouter|lang=fr|France <!-- précisez svp la ville -->|a|audio=A.ogg}}')
    ).toEqual({ file: 'A.ogg', region: 'France' });
    expect(extractPronunciationAudio('* {{écouter|lang=fr|Québec {{populaire|nocat=1}}|py|audio=Q.ogg}}')?.region).toBe(
      'Québec'
    );
  });

  it('compares IPA without dots, ties, stress, length and dental marks', () => {
    expect(comparableIpa('ɛst̪')).toBe(comparableIpa('ɛst'));
    expect(comparableIpa('a l̪‿ɛst̪')).toBe('alɛst');
    expect(comparableIpa('me.zɔ̃')).toBe('mezɔ̃');
    expect(comparableIpa('fis')).not.toBe(comparableIpa('fil'));
    expect(extractPronunciationAudio('* {{écouter|lang=fr|France|fil|audio=Fil.ogg}}', 'fis')).toBeNull();
    expect(extractPronunciationAudio('* {{écouter|lang=fr|France||audio=Any.ogg}}', 'fis')?.file).toBe('Any.ogg');
  });

  it('falls back to a recording without region, skips other languages and non-audio files', () => {
    expect(extractPronunciationAudio('* {{écouter|lang=fr||a.le|audio=Fr-a.ogg}}')).toEqual({
      file: 'Fr-a.ogg',
      region: null,
    });
    expect(extractPronunciationAudio('* {{écouter|lang=en|US|audio=En-a.ogg}}')).toBeNull();
    expect(extractPronunciationAudio('* {{écouter|lang=fr|France|audio=}}')).toBeNull();
    expect(extractPronunciationAudio('* {{écouter|lang=fr|France|audio=Image.png}}')).toBeNull();
    expect(extractPronunciationAudio('no recordings here')).toBeNull();
  });

  it('only reads the French section', () => {
    const page = [
      '== {{langue|fr}} ==',
      '=== {{S|nom|fr}} ===',
      "'''chat''' {{pron|ʃa|fr}} {{m}}",
      '# Petit félin domestique.',
      '== {{langue|en}} ==',
      '* {{écouter|lang=fr|France|audio=Not-this-one.ogg}}',
    ].join('\n');
    expect(extractFrenchSection(page)).not.toContain('Not-this-one');
    expect(parseFrenchWikitext(page)?.audio).toBeNull();
  });

  it('builds a Commons file URL', () => {
    expect(commonsFileUrl('LL-Q150 (fra)-Lyokoï-allé.wav')).toBe(
      'https://commons.wikimedia.org/wiki/Special:FilePath/LL-Q150_(fra)-Lyoko%C3%AF-all%C3%A9.wav'
    );
  });
});
