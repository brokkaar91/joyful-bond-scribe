import { buildTodaySummary, everydayThings, pauseSentence } from '../todaySummary';

const day = (perPackage: Record<string, number>) => ({
  key: 'd',
  perPackage,
  total: Object.values(perPackage).reduce((a, b) => a + b, 0),
});

const chosen = new Set(['insta', 'tiktok', 'yt']);
const summary = (used: number, budgetMin = 120) =>
  buildTodaySummary({ today: day({ insta: used, maps: 300 }), chosen, budgetMin, pauses: { total: 0, letGo: 0 } });

describe('everydayThings', () => {
  it('tells 1h 34m as a film, a walk and pages, rounded down', () => {
    expect(everydayThings(94).map((t) => t.title)).toEqual(['A whole film', 'A 7 km walk', '62 pages of a book']);
  });

  it('picks the block of time that fits', () => {
    expect(everydayThings(200)[0]!.title).toBe('2 whole films');
    expect(everydayThings(85)[0]!.title).toBe('2 episodes of a series');
    expect(everydayThings(45)[0]!.title).toBe('An episode of a series');
    expect(everydayThings(25)[0]!.title).toBe('A power nap');
  });

  it('says nothing about a few minutes', () => {
    expect(everydayThings(9)).toEqual([]);
    expect(everydayThings(10).map((t) => t.icon)).toEqual(['book']);
    expect(everydayThings(12).map((t) => t.icon)).toEqual(['walk', 'book']);
  });
});

describe('buildTodaySummary', () => {
  it('counts the chosen apps only', () => {
    expect(summary(94).minutes).toBe(94);
  });

  it('shows the limit as a meter with minutes left, a warning from 80 %, and minutes over', () => {
    expect(summary(94).limit).toMatchObject({ text: '26m left of your limit of 2 hours', tone: 'ok' });
    expect(summary(94).limit!.used).toBeCloseTo(94 / 120);
    expect(summary(100).limit!.tone).toBe('warning');
    expect(summary(135).limit).toMatchObject({ text: '15m over your limit of 2 hours', tone: 'over', used: 1 });
    expect(summary(94, 0).limit).toBeNull();
  });
});

describe('pauseSentence', () => {
  it('reads as a sentence', () => {
    expect(pauseSentence(0, 0)).toBe('No pauses yet today.');
    expect(pauseSentence(1, 1)).toBe('One pause today, and you closed the app.');
    expect(pauseSentence(5, 2)).toBe('5 pauses today. You closed the app 2×.');
    expect(pauseSentence(3, 0)).toBe('3 pauses today. You opened the app each time — fine.');
  });
});
