import { setLanguage } from '@/i18n';

import { firstStep, INSTEAD_KEYS, insteadButton, insteadIcon, insteadInSentence, insteadWord, MOST_INSTEAD, nextInstead, OWN_MAX, ownInstead, ownWords, type Seen, withSeen, withTyped } from '../instead';

afterEach(() => setLanguage('en'));
const at = (hour: number, minute = 0) => new Date(2027, 0, 14, hour, minute);

describe('what they do instead, in words', () => {
  it('reads as part of the sentence, and as a button', () => {
    setLanguage('nl');
    expect([insteadWord('read'), insteadButton('read')]).toEqual(['lezen', 'Ga lezen']);
    expect([insteadWord('own:gitaar spelen'), insteadButton('own:gitaar spelen')]).toEqual(['gitaar spelen', 'Ga gitaar spelen']);
    setLanguage('en');
    expect([insteadWord('walk'), insteadButton('walk')]).toEqual(['go for a walk', 'Go for a walk now']);
    expect(insteadButton('own:play the guitar')).toBe('Play the guitar now');
  });

  it('names one or two of them, and counts more', () => {
    setLanguage('nl');
    expect(insteadInSentence([])).toEqual({ text: 'iets anders', does: true });
    expect(insteadInSentence(['read'])).toEqual({ text: 'lezen', does: false });
    expect(insteadInSentence(['read', 'walk'])).toEqual({ text: 'lezen of wandelen', does: false });
    // Two long ones would not fit on a small phone.
    expect(insteadInSentence(['music', 'call'])).toEqual({ text: 'een van mijn 2 dingen', does: true });
    expect(insteadInSentence(['read', 'walk', 'tea'])).toEqual({ text: 'een van mijn 3 dingen', does: true });
  });

  it('takes their own words as they belong in a sentence', () => {
    expect(ownInstead('  Gitaar   spelen. ')).toBe('own:gitaar spelen');
    expect(ownInstead('   ')).toBeNull();
    expect(ownInstead('...')).toBeNull();
    expect(ownWords(ownInstead('x'.repeat(80))!)).toHaveLength(OWN_MAX);
    expect(ownWords('read')).toBeNull();
  });

  it('has a word, a picture and four ways to begin for every idea of ours', () => {
    for (const key of INSTEAD_KEYS) {
      expect(insteadWord(key)).toBeTruthy();
      expect(insteadIcon(key)).toBeTruthy();
      const steps = [0, 1, 2, 3].map((n) => firstStep(key, n));
      expect(new Set(steps).size).toBe(4);
      expect(firstStep(key, 4)).toBe(steps[0]);
      // On the button of a small phone.
      for (const step of steps) expect(step!.length).toBeLessThanOrEqual(46);
    }
    expect(insteadIcon('own:koken')).toBe('star');
    expect(firstStep('own:koken', 0)).toBeNull();
  });
});

describe('which one the shield shows', () => {
  /** Every time the shield comes up, from this hour on, a minute apart. */
  function shown(chosen: string[], hour: number, times: number): string[] {
    let seen: Seen = {};
    return Array.from({ length: times }, (_, i) => {
      const now = at(hour, i);
      const id = nextInstead(chosen, seen, now)!;
      seen = withSeen(seen, id, now.getTime());
      return id;
    });
  }

  it('is another one every time, and each gets its turn', () => {
    expect(shown(['read', 'walk', 'own:gitaar spelen'], 15, 7)).toEqual(['read', 'walk', 'own:gitaar spelen', 'read', 'walk', 'own:gitaar spelen', 'read']);
  });

  it('suits the hour: no run in the night, and to bed only in the evening', () => {
    expect(new Set(shown(['walk', 'sleep', 'tea', 'call'], 15, 8))).toEqual(new Set(['walk', 'tea', 'call']));
    expect(new Set(shown(['walk', 'sleep', 'tea', 'call'], 23, 8))).toEqual(new Set(['sleep', 'tea']));
  });

  it('gives another one when they ask for it, also when only one suits the hour', () => {
    const seen = withSeen({}, 'read', at(15).getTime());
    expect(nextInstead(['read', 'sleep'], seen, at(15, 1))).toBe('read');
    expect(nextInstead(['read', 'sleep'], seen, at(15, 1), 'read')).toBe('sleep');
    expect(nextInstead(['read', 'walk', 'sleep'], seen, at(15, 1), 'read')).toBe('walk');
    expect(nextInstead(['read'], seen, at(15, 1), 'read')).toBe('read');
  });

  it('would rather say something that suits less than nothing', () => {
    expect(nextInstead(['walk'], {}, at(23))).toBe('walk');
    expect(nextInstead([], {}, at(23))).toBeNull();
  });

  it('begins in another way when it comes round again', () => {
    let seen: Seen = {};
    const steps = [0, 1, 2, 3, 4].map((i) => {
      seen = withSeen(seen, 'read', at(12, i).getTime());
      return firstStep('read', seen.read!.times - 1);
    });
    expect(new Set(steps.slice(0, 4)).size).toBe(4);
    expect(steps[4]).toBe(steps[0]);
  });
});

describe('something typed and not added yet', () => {
  it('goes along with the big button', () => {
    expect(withTyped(['read'], ' Play the guitar. ')).toEqual(['read', ownInstead('Play the guitar.')]);
    expect(withTyped(['read'], '   ')).toEqual(['read']);
    // Typed twice is there once, and the list has an end.
    expect(withTyped([ownInstead('Cook')!], 'Cook')).toEqual([ownInstead('Cook')]);
    expect(withTyped(Array.from({ length: MOST_INSTEAD }, (_, i) => ownInstead(`Thing ${i}`)!), 'One more')).toHaveLength(MOST_INSTEAD);
  });
});
