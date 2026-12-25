import { buildTodaySummary } from '../todaySummary';

const day = (perPackage: Record<string, number>, opens: Record<string, number> = {}) => ({
  key: 'd',
  perPackage,
  total: Object.values(perPackage).reduce((a, b) => a + b, 0),
  opens,
});

const chosen = new Set(['insta', 'tiktok', 'yt']);
const summary = (used: number) => buildTodaySummary({ today: day({ insta: used, maps: 300 }, { insta: 12, tiktok: 8, maps: 40 }), chosen, letGo: 2 });

describe('buildTodaySummary', () => {
  it('counts minutes and opens of the chosen apps only, and the let-gos', () => {
    expect(summary(94)).toEqual({ scope: 'apps', minutes: 94, opens: 20, letGo: 2 });
  });

  it('never sits empty: the whole phone while the chosen apps have almost nothing', () => {
    expect(buildTodaySummary({ today: day({ whatsapp: 200, insta: 3 }), chosen, letGo: 0 })).toMatchObject({ scope: 'phone', minutes: 203 });
  });
});
