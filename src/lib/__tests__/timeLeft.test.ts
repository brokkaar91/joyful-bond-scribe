import { setLanguage } from '../../i18n';
import type { Deal } from '../deal';
import type { Plan } from '../plan';
import { barOf, mostUrgent, turnsView, type WidgetState } from '../timeLeft';

const deal: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
/** Thursday 14 January 2027. */
const at = (h: number, m = 0, day = 14, s = 0) => new Date(2027, 0, day, h, m, s);
const state = (over: Partial<WidgetState> = {}): WidgetState => ({
  day: '2027-01-14',
  apps: [
    { pkg: 'ig', label: 'Instagram', deal, used: 1 },
    { pkg: 'tt', label: 'TikTok', deal: { ...deal, times: 2 }, used: 2 },
    { pkg: 'sc', label: 'Snapchat', deal: { ...deal, times: null }, used: 9 },
  ],
  plans: [],
  skips: {},
  ...over,
});
const study: Plan = { id: 'p', label: 'Study', days: [4], fromHour: 9, toHour: 12, packages: ['*'], unbreakable: false, enabled: true };
afterEach(() => setLanguage('en'));

describe('the turns on the widget', () => {
  it('adds up what is left, and shows each app', () => {
    const v = turnsView(state(), at(14))!;
    expect(v).toMatchObject({ total: '2 times', unit: 'left today', share: 2 / 5, tone: 'turns' });
    expect(v.apps.map((a) => [a.short, a.long, a.share, a.tone])).toEqual([
      ['2×', '2 times left', 2 / 3, 'turns'],
      ['up', 'Used up', 0, 'out'],
      ['∞', 'no maximum', 1, 'turns'],
    ]);
  });

  it('gives every turn back on a new day, also when ScreenLimit did not run', () => {
    expect(turnsView(state(), at(8, 0, 15))!.total).toBe('5 times');
    // Not at midnight: the day starts at 06:00.
    const late = state({ apps: [{ pkg: 'ig', label: 'Instagram', deal: { ...deal, from: null }, used: 3 }] });
    expect(turnsView(late, at(1, 0, 15))!.total).toBe('0 times');
  });

  it('says until when everything is closed at night', () => {
    expect(turnsView(state(), at(23))).toMatchObject({ total: 'Closed', unit: 'until 07:00', share: 0, tone: 'out' });
    setLanguage('nl');
    expect(turnsView(state(), at(23))).toMatchObject({ total: 'Dicht', unit: 'tot 07:00' });
  });

  it('closes one app that is done for today, or never opens', () => {
    const apps = state().apps;
    const v = turnsView(state({ apps: [{ ...apps[0]!, doneUntil: at(6, 0, 15).getTime() }, { ...apps[1]!, deal: { ...deal, times: 0 }, used: 0 }, apps[2]!] }), at(14))!;
    expect(v.apps.map((a) => [a.short, a.tone])).toEqual([['closed', 'out'], ['closed', 'out'], ['∞', 'turns']]);
    expect(v.unit).toBe('left today');
    expect(turnsView(state({ apps: [{ ...apps[0]!, doneUntil: at(6, 0, 15).getTime() }] }), at(7, 1, 15))!.total).toBe('3 times');
  });

  it('knows an app without a maximum only, and no app at all', () => {
    expect(turnsView(state({ apps: state().apps.slice(2) }), at(14))).toMatchObject({ total: 'no maximum', share: 1, tone: 'turns' });
    expect(turnsView(state({ apps: [] }), at(14))).toBeNull();
  });

  it('closes the apps of a set time, by the clock, without ScreenLimit', () => {
    const some = state({ plans: [{ ...study, packages: ['ig'] }] });
    expect(turnsView(some, at(8, 59))!.apps[0]!.short).toBe('2×');
    expect(turnsView(some, at(9))!.apps.map((a) => a.short)).toEqual(['closed', 'up', '∞']);
    // It is closed for a while, not used up: the turns are still there, as on Today.
    expect(turnsView(some, at(9))).toMatchObject({ total: '2 times', share: 2 / 5, tone: 'turns' });
    expect(turnsView(some, at(12))!.apps[0]!.short).toBe('2×');
    expect(turnsView({ ...some, skips: { p: at(12).getTime() } }, at(10))!.apps[0]!.short).toBe('2×');
  });
});

describe('a turn that runs', () => {
  const runs = (until: number, over: Partial<WidgetState> = {}) => state({ apps: state().apps.map((a, i) => (i ? a : { ...a, used: 2, until })), ...over });

  it('stands under its app in minutes, until it ends', () => {
    const v = turnsView(runs(at(14, 6, 14, 20).getTime()), at(14))!;
    expect(v.apps[0]).toMatchObject({ tone: 'runs', left: 1, of: 3 });
    expect(v.apps[0]!.short).toMatch(/^7.min$/);
    expect(v.apps[0]!.long).toMatch(/^7.min left$/);
    expect(v.apps[0]!.share).toBeCloseTo(0.633, 2);
    expect(v.runsUntil).toBe(at(14, 6, 14, 20).getTime());
    expect(turnsView(runs(at(14).getTime()), at(14))).toMatchObject({ runsUntil: null });
    expect(turnsView(runs(at(14).getTime()), at(14))!.apps[0]!.short).toBe('1×');
  });

  it('is over when the app closes: a set time, or the evening', () => {
    const until = at(9, 30).getTime();
    expect(turnsView(runs(until, { plans: [{ ...study, packages: ['ig'] }] }), at(9, 10))!.apps[0]!.short).toBe('closed');
    // One that closes them all has the bar: here it is about what they keep.
    expect(turnsView(runs(until, { plans: [study] }), at(9, 10))).toMatchObject({ runsUntil: null, total: '1 time' });
    expect(turnsView(runs(at(23, 10).getTime()), at(23))!.apps[0]!.short).toBe('closed');
  });

  it('knows when nothing opens any more', () => {
    expect(turnsView(state(), at(23))!.shut).toBe(true);
    expect(turnsView(state(), at(14))!.shut).toBe(false);
  });
});

describe('the bar below', () => {
  const span = { startedAt: at(20).getTime(), endsAt: at(20, 30).getTime() };
  const say = (h: number, m: number, s = 0) => barOf(state(), span, at(h, m, 14, s).getTime());

  it('says how long "Quiet time" still takes, and until when', () => {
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
    expect(turnsView(all, at(10, 30))!.total).toBe('2 times');
    // Not for one that closes only some, or was ended early.
    expect(barOf(state({ plans: [{ ...study, packages: ['ig'] }] }), null, at(10, 30).getTime())).toBeNull();
    expect(barOf({ ...all, skips: { p: at(12).getTime() } }, null, at(10, 30).getTime())).toBeNull();
    // Both at once: what someone tapped just now goes first.
    expect(barOf(all, { startedAt: at(10).getTime(), endsAt: at(11).getTime() }, at(10, 30).getTime())!.until).toBe('Closed until 11:00');
  });
});

describe('the apps there is room for', () => {
  const four = turnsView(state({ apps: [...state().apps.slice(0, 2), { pkg: 'yt', label: 'YouTube', deal: { ...deal, times: 4 }, used: 0 }, { pkg: 'sc', label: 'Snapchat', deal: { ...deal, times: 1 }, used: 0 }] }), at(14))!.apps;

  it('go to the apps that run out first, used-up ones last, in their own order', () => {
    expect(mostUrgent(four, 4)).toEqual(four);
    expect(mostUrgent(four, 3).map((a) => a.pkg)).toEqual(['ig', 'yt', 'sc']);
    expect(mostUrgent(four, 2).map((a) => a.pkg)).toEqual(['ig', 'sc']);
    expect(mostUrgent(four, 0)).toEqual([]);
  });

  it('always have the one with a turn that runs', () => {
    const runs = four.map((a) => (a.pkg === 'tt' ? { ...a, tone: 'runs' as const } : a));
    expect(mostUrgent(runs, 2).map((a) => a.pkg)).toEqual(['tt', 'sc']);
  });
});
