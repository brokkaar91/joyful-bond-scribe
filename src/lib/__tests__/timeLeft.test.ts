import { setLanguage } from '../../i18n';
import { FIRST_DEAL, type Deal } from '../deal';
import type { Plan } from '../plan';
import { barOf, leftView, mostUrgent, type WidgetState } from '../timeLeft';

const MIN = 60_000;
const deal: Deal = FIRST_DEAL;
/** Thursday 14 January 2027. */
const at = (h: number, m = 0, day = 14, s = 0) => new Date(2027, 0, day, h, m, s);
const state = (over: Partial<WidgetState> = {}): WidgetState => ({
  day: '2027-01-14',
  apps: [
    { pkg: 'ig', label: 'Instagram', deal, left: 17.4 * MIN, up: false },
    { pkg: 'tt', label: 'TikTok', deal: { ...deal, day: 20 }, left: 0, up: true },
    { pkg: 'sc', label: 'Snapchat', deal: { ...deal, day: null }, left: null, up: false },
  ],
  plans: [],
  skips: {},
  ...over,
});
const study: Plan = { id: 'p', label: 'Study', days: [4], fromHour: 9, toHour: 12, packages: ['*'], unbreakable: false, enabled: true };
afterEach(() => setLanguage('en'));

describe('the minutes on the widget', () => {
  const plain = (t: string) => t.replace(/\u00a0/g, ' ');
  it('adds up what is left, and shows each app', () => {
    const v = leftView(state(), at(14))!;
    expect(v).toMatchObject({ unit: 'left today', share: 18 / 50, tone: 'left', shut: false });
    expect(plain(v.total)).toBe('18 min');
    expect(v.apps.map((a) => [plain(a.short), plain(a.long), a.share, a.tone])).toEqual([
      ['18 min', '18 min left', 0.6, 'left'],
      ['0 min', 'Used up', 0, 'out'],
      ['∞', 'no maximum', 1, 'left'],
    ]);
  });

  it('gives every minute back on a new day, also when Turtle Mode did not run', () => {
    expect(plain(leftView(state(), at(8, 0, 15))!.total)).toBe('50 min');
    // Not at midnight: the day starts at 06:00.
    const late = state({ apps: [{ pkg: 'ig', label: 'Instagram', deal: { ...deal, from: null }, left: 0, up: true }] });
    expect(plain(leftView(late, at(1, 0, 15))!.total)).toBe('0 min');
  });

  it('says until when everything is closed at night', () => {
    expect(leftView(state(), at(23))).toMatchObject({ total: 'Closed', unit: 'until 07:00', share: 0, tone: 'out', shut: true });
    setLanguage('nl');
    expect(leftView(state(), at(23))).toMatchObject({ total: 'Dicht', unit: 'tot 07:00' });
  });

  it('closes one app that is done for today, never opens, or not yet', () => {
    const [ig, tt, sc] = state().apps as [WidgetState['apps'][0], WidgetState['apps'][0], WidgetState['apps'][0]];
    const v = leftView(state({ apps: [{ ...ig, doneUntil: at(6, 0, 15).getTime() }, { ...tt, deal: { ...deal, day: 0 }, left: 0 }, sc] }), at(14))!;
    expect(v.apps.map((a) => [a.short, a.tone])).toEqual([['closed', 'out'], ['closed', 'out'], ['∞', 'left']]);
    expect(plain(leftView(state({ apps: [{ ...ig, doneUntil: at(6, 0, 15).getTime() }] }), at(7, 1, 15))!.total)).toBe('30 min');
    // Closed for the morning: those minutes are still there.
    const early = state({ apps: [{ ...ig, deal: { ...deal, early: 9 } }, sc] });
    expect(leftView(early, at(8))!.apps[0]).toMatchObject({ short: 'closed', left: 18, tone: 'out' });
  });

  it('knows an app without a maximum only, and no app at all', () => {
    expect(leftView(state({ apps: state().apps.slice(2) }), at(14))).toMatchObject({ total: 'no maximum', share: 1, tone: 'left' });
    expect(leftView(state({ apps: [] }), at(14))).toBeNull();
  });

  it('writes a lot in hours, and extra minutes never as more than full', () => {
    const ig = state().apps[0]!;
    expect(plain(leftView(state({ apps: [{ ...ig, deal: { ...deal, day: 120 }, left: 110 * MIN }] }), at(14))!.apps[0]!.short)).toBe('1h 50m');
    expect(leftView(state({ apps: [{ ...ig, left: 35 * MIN }] }), at(14))).toMatchObject({ share: 1 });
  });

  it('closes the apps of a set time, by the clock, without Turtle Mode', () => {
    const some = state({ plans: [{ ...study, packages: ['ig'] }] });
    const first = (s: WidgetState, h: number, m = 0) => plain(leftView(s, at(h, m))!.apps[0]!.short);
    expect(first(some, 8, 59)).toBe('18 min');
    expect(leftView(some, at(9))!.apps.map((a) => a.short)).toEqual(['closed', '0 min', '∞']);
    // It is closed for a while, not used up: the minutes are still there, as on Today.
    expect(leftView(some, at(9))).toMatchObject({ share: 18 / 50, tone: 'left' });
    expect(first(some, 12)).toBe('18 min');
    expect(first({ ...some, skips: { p: at(12).getTime() } }, 10)).toBe('18 min');
  });
});

describe('the bar below', () => {
  const span = { startedAt: at(20).getTime(), endsAt: at(20, 30).getTime() };
  const say = (h: number, m: number, s = 0) => barOf(state(), span, at(h, m, 14, s).getTime());

  it('says how long "Shield up" still takes, and until when', () => {
    expect(say(20, 6)).toMatchObject({ until: 'Closed until 20:30', endsAt: span.endsAt });
    expect(say(20, 6)!.left).toMatch(/^24.min left$/);
    expect(say(20, 6)!.share).toBeCloseTo(0.8);
  });

  it('counts down to the last minute, and is gone when it ends', () => {
    expect(say(20, 29, 40)!.left).toMatch(/^1.min left$/);
    expect(say(20, 30)).toBeNull();
    expect(barOf(null, null, at(20).getTime())).toBeNull();
  });

  it('writes a long one in hours', () => {
    expect(barOf(null, { startedAt: at(20).getTime(), endsAt: at(22).getTime() }, at(20, 6).getTime())!.left).toMatch(/^1h.54m left$/);
  });

  it('is there for a set time that closes them all, with what they keep above it', () => {
    const all = state({ plans: [study] });
    expect(barOf(all, null, at(10, 30).getTime())).toMatchObject({ until: 'Study until 12:00', share: 0.5 });
    expect(leftView(all, at(10, 30))!.total).toMatch(/^18.min$/);
    // Not for one that closes only some, or was ended early.
    expect(barOf(state({ plans: [{ ...study, packages: ['ig'] }] }), null, at(10, 30).getTime())).toBeNull();
    expect(barOf({ ...all, skips: { p: at(12).getTime() } }, null, at(10, 30).getTime())).toBeNull();
    // Both at once: what someone tapped just now goes first.
    expect(barOf(all, { startedAt: at(10).getTime(), endsAt: at(11).getTime() }, at(10, 30).getTime())!.until).toBe('Closed until 11:00');
  });
});

describe('the apps there is room for', () => {
  const app = (pkg: string, day: number, left: number) => ({ pkg, label: pkg, deal: { ...deal, day }, left: left * MIN, up: left === 0 });
  const four = leftView(state({ apps: [app('ig', 30, 18), app('tt', 20, 0), app('yt', 60, 44), app('sc', 10, 6)] }), at(14))!.apps;

  it('go to the apps that run out first, used-up ones last, in their own order', () => {
    expect(mostUrgent(four, 4)).toEqual(four);
    expect(mostUrgent(four, 3).map((a) => a.pkg)).toEqual(['ig', 'yt', 'sc']);
    expect(mostUrgent(four, 2).map((a) => a.pkg)).toEqual(['ig', 'sc']);
    expect(mostUrgent(four, 0)).toEqual([]);
  });
});
