import { normalizeQuestion, phrasesOf, tokenize } from './vn-text';

describe('normalizeQuestion', () => {
  it('reads two writings of one question as the same question', () => {
    expect(
      normalizeQuestion('Hợp đồng thuê nhà có cần công chứng không?'),
    ).toBe(normalizeQuestion('hợp đồng thuê nhà có cần công chứng không'));
    expect(normalizeQuestion('  Ly   hôn  đơn phương ...  ')).toBe(
      'ly hôn đơn phương',
    );
  });

  it('keeps the diacritics, which are part of the word', () => {
    // "hòa" and "hoa" are different words; stripping tones would merge
    // questions that have nothing to do with each other.
    expect(normalizeQuestion('Hoà giải')).not.toBe(
      normalizeQuestion('Hoa giải'),
    );
  });

  it('is empty for a question with nothing but punctuation', () => {
    expect(normalizeQuestion('???')).toBe('');
    expect(tokenize('???')).toEqual([]);
  });
});

describe('phrasesOf', () => {
  it('counts every run up to the length asked for', () => {
    expect([...phrasesOf('tranh chấp đất đai', 3)]).toEqual([
      'tranh chấp',
      'tranh chấp đất',
      'chấp đất',
      'chấp đất đai',
      'đất đai',
    ]);
    // The default reaches a whole expression, which is what lets the
    // ranking drop the windows of it (rankPhrases).
    expect(phrasesOf('tranh chấp đất đai')).toContain('tranh chấp đất đai');
  });

  it('throws away the runs that open or close on a grammar word', () => {
    const phrases = phrasesOf('Tôi muốn hỏi về hợp đồng lao động');
    expect(phrases.has('hợp đồng lao')).toBe(true);
    expect(phrases.has('lao động')).toBe(true);
    // "tôi", "muốn", "về" are stopwords, so nothing starts or ends on them.
    expect(phrases.has('tôi muốn')).toBe(false);
    expect(phrases.has('hỏi về')).toBe(false);
    expect(phrases.has('về hợp đồng')).toBe(false);
    // "hỏi" is not a stopword, so it can still open a run.
    expect(phrases.has('hỏi hợp')).toBe(false);
    expect(phrases.has('hợp đồng lao động')).toBe(true);
  });

  it('counts a phrase once however often one question repeats it', () => {
    const phrases = phrasesOf('Đất đai, đất đai và đất đai');
    expect([...phrases].filter((phrase) => phrase === 'đất đai')).toHaveLength(
      1,
    );
  });

  it('leaves out bare numbers, but keeps the article they name', () => {
    const phrases = phrasesOf('Điều 123 Bộ luật Dân sự');
    expect(phrases.has('123')).toBe(false);
    expect(phrases.has('điều 123')).toBe(true);
  });

  it('counts nothing in a question of one syllable', () => {
    expect(phrasesOf('Đất?').size).toBe(0);
  });
});
