import { buildTodaySummary, everydayThings, wonBackLine } from '../todaySummary';

const day = (perPackage: Record<string, number>, opens: Record<string, number> = {}) => ({
  key: 'd',
  perPackage,
  total: Object.values(perPackage).reduce((a, b) => a + b, 0),
  opens,
});

const chosen = new Set(['insta', 'tiktok', 'yt']);
const summary = (used: number, over: Partial<Parameters<typeof buildTodaySummary>[0]> = {}) =>
  buildTodaySummary({
    today: day({ insta: used, maps: 300 }, { insta: 12, tiktok: 8, maps: 40 }),
    chosen,
    budgetMin: 120,
    beforeDaily: 150,
    wonBackWeek: null,
    pauses: { total: 5, letGo: 2 },
    ...over,
  });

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
  it('counts minutes and opens of the chosen apps only, and the let-gos', () => {
    const s = summary(94);
    expect(s.minutes).toBe(94);
    expect(s.opens).toBe(20);
    expect(s.letGo).toBe(2);
  });

  it('says the goal is less than before, and where today stands', () => {
    expect(summary(94).goal).toEqual({
      text: 'Your goal: under 2 hours a day, 30m less than your usual 2h 30m.',
      today: '26m to go today.',
      over: false,
    });
    expect(summary(135).goal).toMatchObject({ today: 'Past it today. Tomorrow is new.', over: true });
    expect(summary(94, { beforeDaily: 0 }).goal!.text).toBe('Your goal: under 2 hours a day.');
    expect(summary(120).goal).toMatchObject({ over: true });
    expect(summary(94, { budgetMin: 0 }).goal).toBeNull();
  });
});

describe('the block never sits empty', () => {
  it('falls back to the whole phone while the chosen apps have almost nothing', () => {
    const s = buildTodaySummary({
      today: day({ whatsapp: 200, insta: 3 }),
      chosen,
      budgetMin: 120,
      beforeDaily: 0,
      wonBackWeek: null,
      pauses: { total: 0, letGo: 0 },
    });
    expect(s.scope).toBe('phone');
    expect(s.minutes).toBe(203);
    expect(s.things[0]!.title).toBe('2 whole films');
    // The goal stays about the chosen apps.
    expect(s.goal!.today).toBe('1h 57m to go today.');
  });

  it('stays on the chosen apps once they have time', () => {
    expect(summary(94).scope).toBe('apps');
  });
});

describe('wonBackLine', () => {
  it('tells the week as everyday things', () => {
    expect(wonBackLine(439)).toBe('This week you won back 7h 19m: about 4 whole films.');
    expect(wonBackLine(15)).toBe('This week you won back 15m: about a 1 km walk.');
  });

  it('stays quiet until there is something to say', () => {
    expect(wonBackLine(null)).toBeNull();
    expect(wonBackLine(5)).toBeNull();
  });
});
