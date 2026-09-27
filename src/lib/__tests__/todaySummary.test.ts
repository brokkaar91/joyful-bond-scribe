import { buildTodaySummary, pauseSentence } from '../todaySummary';

const day = (perPackage: Record<string, number>) => ({
  key: 'd',
  perPackage,
  total: Object.values(perPackage).reduce((a, b) => a + b, 0),
});

const chosen = new Set(['insta', 'tiktok', 'yt']);

describe('buildTodaySummary', () => {
  it('compares today, yesterday and before, on one scale, for the chosen apps only', () => {
    const s = buildTodaySummary({
      today: day({ insta: 60, tiktok: 34, maps: 200 }),
      yesterday: day({ insta: 100, tiktok: 30 }),
      beforeDaily: 165,
      chosen,
      budgetMin: 120,
      pauses: { total: 5, letGo: 2 },
    });
    expect(s.bars.map((b) => [b.id, b.minutes])).toEqual([
      ['today', 94],
      ['yesterday', 130],
      ['before', 165],
    ]);
    expect(s.bars[2]!.share).toBe(1);
    expect(s.bars[0]!.share).toBeCloseTo(94 / 165);
  });

  it('leaves out what it cannot know', () => {
    const s = buildTodaySummary({
      today: day({}),
      yesterday: null,
      beforeDaily: 0,
      chosen,
      budgetMin: 0,
      pauses: { total: 0, letGo: 0 },
    });
    expect(s.bars.map((b) => b.id)).toEqual(['today']);
    expect(s.bars[0]!.share).toBe(0);
    expect(s.limit).toBeNull();
    expect(s.topApps).toEqual([]);
    expect(s.pauses).toBe('No pauses yet today.');
  });

  it('says the limit as minutes left, a warning from 80 %, and minutes over', () => {
    const at = (used: number) =>
      buildTodaySummary({ today: day({ insta: used }), yesterday: null, beforeDaily: 0, chosen, budgetMin: 120, pauses: { total: 0, letGo: 0 } }).limit!;
    expect(at(94)).toMatchObject({ text: '26m left · your limit is 2 hours', tone: 'ok' });
    expect(at(100).tone).toBe('warning');
    expect(at(135)).toMatchObject({ text: '15m too much · your limit is 2 hours', tone: 'over', used: 1 });
  });

  it('lists the three chosen apps used most today', () => {
    const s = buildTodaySummary({
      today: day({ insta: 20, tiktok: 50, yt: 10, maps: 90 }),
      yesterday: null,
      beforeDaily: 0,
      chosen: new Set(['insta', 'tiktok', 'yt', 'x']),
      budgetMin: 0,
      pauses: { total: 0, letGo: 0 },
    });
    expect(s.topApps.map((a) => a.packageName)).toEqual(['tiktok', 'insta', 'yt']);
    expect(s.topApps[0]!.share).toBe(1);
  });
});

describe('pauseSentence', () => {
  it('reads as a sentence', () => {
    expect(pauseSentence(1, 1)).toBe('One pause today, and you closed the app.');
    expect(pauseSentence(5, 2)).toBe('5 pauses today. You closed the app 2×.');
    expect(pauseSentence(3, 0)).toBe('3 pauses today. You opened the app each time — fine.');
  });
});
