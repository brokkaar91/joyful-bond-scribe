import { daysUnder, resistRate, thinkFirstRate, tipFor } from '../insights';

describe('daysUnder', () => {
  it('counts the days below the before-average', () => {
    expect(daysUnder([100, 140, 130], 130)).toBe(1);
  });

  it('claims nothing without a before', () => {
    expect(daysUnder([10, 20], 0)).toBe(0);
  });
});

describe('resistRate', () => {
  it('counts let-go and alternatives as resisted, only among answered pauses', () => {
    const rows = [
      { package: 'a', outcome: 'let-go', alternative: null },
      { package: 'a', outcome: 'alternative', alternative: 'walk' },
      { package: 'a', outcome: 'opened', alternative: null },
      { package: 'a', outcome: 'intention', alternative: null },
      { package: 'a', outcome: null, alternative: null },
      { package: 'a', outcome: 'blocked', alternative: null },
    ];
    expect(resistRate(rows)).toEqual({ resisted: 2, total: 4, pct: 50 });
    expect(resistRate([])).toEqual({ resisted: 0, total: 0, pct: 0 });
  });
});

describe('thinkFirstRate', () => {
  it('only looks at AI apps', () => {
    const isAi = (p: string) => p === 'gpt';
    const rows = [
      { package: 'gpt', outcome: 'let-go', alternative: 'thought-first' },
      { package: 'gpt', outcome: 'opened', alternative: null },
      { package: 'insta', outcome: 'let-go', alternative: 'thought-first' },
    ];
    expect(thinkFirstRate(rows, isAi)).toEqual({ thought: 1, total: 2 });
  });
});

describe('tipFor', () => {
  it('suggests something for each time band, and nothing without data', () => {
    // A set time that starts when it pulls; late at night it is the evening of the agreement itself.
    expect((['morning', 'midday', 'evening', 'late'] as const).map((band) => tipFor(band)?.from)).toEqual([7, 12, 19, null]);
    expect(tipFor('evening')?.action).toBe('Close them from 19:00');
    expect(tipFor(null)).toBeNull();
  });
});
