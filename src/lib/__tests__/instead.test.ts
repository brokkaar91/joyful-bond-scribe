import { setLanguage } from '@/i18n';

import { INSTEAD_KEYS, OWN_MAX, insteadButton, insteadIcon, insteadWord, ownInstead, ownWords } from '../instead';

afterEach(() => setLanguage('en'));

describe('what they do instead', () => {
  it('reads as part of the sentence, and as a button', () => {
    setLanguage('nl');
    expect([insteadWord('read'), insteadButton('read')]).toEqual(['lezen', 'Ga lezen']);
    expect([insteadWord('own:gitaar spelen'), insteadButton('own:gitaar spelen')]).toEqual(['gitaar spelen', 'Ga gitaar spelen']);
    expect([insteadWord(undefined), insteadButton(undefined)]).toEqual(['iets anders doen', 'Iets anders doen']);
    setLanguage('en');
    expect([insteadWord('walk'), insteadButton('walk')]).toEqual(['go for a walk', 'Go for a walk now']);
    expect(insteadButton('own:play the guitar')).toBe('Play the guitar now');
  });

  it('takes their own words as they belong in a sentence', () => {
    expect(ownInstead('  Gitaar   spelen. ')).toBe('own:gitaar spelen');
    expect(ownInstead('   ')).toBeNull();
    expect(ownInstead('...')).toBeNull();
    expect(ownWords(ownInstead('x'.repeat(80))!)).toHaveLength(OWN_MAX);
    expect(ownWords('read')).toBeNull();
    expect(ownWords(undefined)).toBeNull();
  });

  it('has a word and a picture for every idea of ours', () => {
    for (const key of INSTEAD_KEYS) {
      expect(insteadWord(key)).not.toBe(insteadWord(undefined));
      expect(insteadIcon(key)).toBeTruthy();
    }
    expect(insteadIcon('own:koken')).toBe('star');
    expect(insteadIcon(undefined)).toBeUndefined();
  });
});
