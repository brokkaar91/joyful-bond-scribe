import { buildTodaySummary, wonBackLine } from '../todaySummary';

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
    // The goal stays about the chosen apps.
    expect(s.goal!.today).toBe('1h 57m to go today.');
  });

  it('stays on the chosen apps once they have time', () => {
    expect(summary(94).scope).toBe('apps');
  });
});

describe('wonBackLine', () => {
  it('tells the week in one plain sentence', () => {
    expect(wonBackLine(439)).toBe('This week you won back 7h 19m.');
    expect(wonBackLine(15)).toBe('This week you won back 15m.');
  });

  it('stays quiet until there is something to say', () => {
    expect(wonBackLine(null)).toBeNull();
    expect(wonBackLine(5)).toBeNull();
  });
});
