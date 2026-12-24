import { setLanguage } from '../../i18n';
import { focusLeft, mostUrgent, nextState, ringPath, shortTime, timeLeft, type LeftState } from '../timeLeft';

const INSTAGRAM = { pkg: 'ig', label: 'Instagram', limit: 45 };
const TIKTOK = { pkg: 'tt', label: 'TikTok', limit: 30 };
const YOUTUBE = { pkg: 'yt', label: 'YouTube', limit: 60 };
const SNAPCHAT = { pkg: 'sc', label: 'Snapchat', limit: 20 };
const ALL = [INSTAGRAM, TIKTOK, YOUTUBE, SNAPCHAT];
const EVENING = { ig: 41, tt: 30, yt: 28, sc: 14 };

const state = (over: Partial<LeftState> = {}): LeftState => ({ day: '2026-12-24', apps: ALL, total: 0, used: EVENING, kept: null, ...over });

describe('what is left of the App limits', () => {
  it('per app, and all of them together', () => {
    const v = timeLeft(state())!;
    expect(v.apps.map((a) => [a.label, a.left, a.tone])).toEqual([
      ['Instagram', 4, 'low'],
      ['TikTok', 0, 'out'],
      ['YouTube', 32, 'ok'],
      ['Snapchat', 6, 'ok'],
    ]);
    expect(v.left).toBe(42);
    expect(v.share).toBeCloseTo(42 / 155);
  });

  it('turns amber where the app gives its heads-up: at 80%', () => {
    const tone = (used: number) => timeLeft(state({ apps: [YOUTUBE], used: { yt: used } }))!.tone;
    expect(tone(47)).toBe('ok');
    expect(tone(48)).toBe('low');
    expect(tone(59.8)).toBe('low');
    expect(tone(60)).toBe('out');
  });

  it('never says 0 while there is a bit left, nor less than nothing', () => {
    const left = (used: number) => timeLeft(state({ apps: [SNAPCHAT], used: { sc: used } }))!.left;
    expect(left(19.9)).toBe(1);
    expect(left(20)).toBe(0);
    expect(left(75)).toBe(0);
    expect(left(0)).toBe(20);
  });

  it('leaves out an app without a limit, and says nothing without any', () => {
    expect(timeLeft(state({ apps: [INSTAGRAM, { ...TIKTOK, limit: 0 }] }))!.apps).toHaveLength(1);
    expect(timeLeft(state({ apps: [] }))).toBeNull();
    expect(timeLeft(state({ apps: [{ ...TIKTOK, limit: 0 }] }))).toBeNull();
  });

  it('knows the one limit for all apps together, from before App limits', () => {
    const v = timeLeft(state({ apps: ALL.map((a) => ({ ...a, limit: 0 })), total: 120 }))!;
    expect(v.apps).toHaveLength(0);
    expect(v.left).toBe(7);
    expect(v.tone).toBe('low');
    expect(timeLeft(state({ apps: [], total: 120 }))).toBeNull();
  });

  it('has nothing left for an app that is done for today, until the morning', () => {
    const six = new Date(2026, 11, 25, 6).getTime();
    const closed = state({ apps: [INSTAGRAM, { ...YOUTUBE, closedUntil: six }] });
    expect(timeLeft(closed, six - 1)!.apps.map((a) => a.left)).toEqual([4, 0]);
    expect(timeLeft(closed, six - 1)!.left).toBe(4);
    expect(timeLeft(closed, six)!.apps.map((a) => a.left)).toEqual([4, 32]);
  });

  it('shows what you kept yesterday, until you open one of the apps', () => {
    expect(timeLeft(state({ used: {}, kept: 28 }))!.kept).toBe(28);
    expect(timeLeft(state({ used: { ig: 0.4 }, kept: 28 }))!.kept).toBe(28);
    expect(timeLeft(state({ used: { ig: 2 }, kept: 28 }))!.kept).toBeNull();
    expect(timeLeft(state({ used: {}, kept: null }))!.kept).toBeNull();
  });
});

describe('a new day on the widget', () => {
  const now = { apps: ALL, total: 0, day: '2026-12-25', yesterday: '2026-12-24', used: {} };

  it('counts what was kept, from the whole day before', () => {
    // Snapchat went on after the widget was last drawn: 14 became 18 minutes.
    expect(nextState(state(), { ...now, usedYesterday: { ...EVENING, sc: 18 } }).kept).toBe(4 + 0 + 32 + 2);
  });

  it('counts an app that was closed for the day, too: what was not used was kept', () => {
    const six = new Date(2026, 11, 25, 6).getTime();
    const before = state({ apps: ALL.map((a) => (a === YOUTUBE ? { ...a, closedUntil: six } : a)) });
    expect(nextState(before, { ...now, usedYesterday: EVENING }).kept).toBe(42);
  });

  it('uses the limits as they were then', () => {
    const lower = ALL.map((a) => ({ ...a, limit: 10 }));
    expect(nextState(state(), { ...now, apps: lower, usedYesterday: EVENING }).kept).toBe(42);
  });

  it('keeps it all day, and drops it the next', () => {
    const morning = nextState(state(), { ...now, usedYesterday: EVENING });
    expect(nextState(morning, { ...now, used: { ig: 12 }, usedYesterday: EVENING }).kept).toBe(42);
    const next = nextState(morning, { ...now, day: '2026-12-26', yesterday: '2026-12-25', usedYesterday: { ig: 45, tt: 30, yt: 60, sc: 20 } });
    expect(next.kept).toBeNull();
  });

  it('says nothing about a day it does not know', () => {
    expect(nextState(null, { ...now, usedYesterday: EVENING }).kept).toBeNull();
    // Nothing measured: usage access was off.
    expect(nextState(state(), { ...now, usedYesterday: null }).kept).toBeNull();
    // Two days ago is not yesterday.
    expect(nextState(state({ day: '2026-12-22' }), { ...now, usedYesterday: EVENING }).kept).toBeNull();
  });
});

describe('the rings', () => {
  const apps = timeLeft(state())!.apps;

  it('go to the apps that run out first, used-up ones last, in their own order', () => {
    expect(mostUrgent(apps, 4)).toEqual(apps);
    expect(mostUrgent(apps, 3).map((a) => a.pkg)).toEqual(['ig', 'yt', 'sc']);
    expect(mostUrgent(apps, 2).map((a) => a.pkg)).toEqual(['ig', 'sc']);
    expect(mostUrgent(apps, 0)).toEqual([]);
  });

  it('are drawn clockwise from the top', () => {
    expect(ringPath(0.25, 22, 20)).toBe('M22 2A20 20 0 0 1 42.00 22.00');
    expect(ringPath(0.75, 22, 20)).toBe('M22 2A20 20 0 1 1 2.00 22.00');
    // Full: as good as closed, and never past the start.
    expect(ringPath(1, 22, 20)).toBe('M22 2A20 20 0 1 1 21.99 2.00');
    expect(ringPath(3, 22, 20)).toBe(ringPath(1, 22, 20));
  });

  it('carry a time that fits under them', () => {
    expect(shortTime(4)).toBe('4m');
    expect(shortTime(65)).toBe('1h 05');
    setLanguage('nl');
    expect(shortTime(65)).toBe('1u 05');
    setLanguage('en');
  });
});

describe('the green bar of a running Focus', () => {
  const at = (h: number, m: number, s = 0) => new Date(2026, 11, 24, h, m, s).getTime();
  const span = { startedAt: at(20, 0), endsAt: at(20, 30) };

  it('says how long it still takes, and until when', () => {
    const v = focusLeft(span, at(20, 6))!;
    expect(v.left).toMatch(/^24.min left$/);
    expect(v.until).toBe('Focus until 20:30');
    expect(v.share).toBeCloseTo(0.8);
  });

  it('counts down to the last minute, and is gone when it ends', () => {
    expect(focusLeft(span, at(20, 0))!.left).toMatch(/^30.min left$/);
    expect(focusLeft(span, at(20, 29, 40))!.left).toMatch(/^1.min left$/);
    expect(focusLeft(span, at(20, 30))).toBeNull();
    expect(focusLeft(null, at(20, 0))).toBeNull();
  });

  it('writes a long one in hours', () => {
    expect(focusLeft({ startedAt: at(20, 0), endsAt: at(22, 0) }, at(20, 6))!.left).toMatch(/^1h.54m left$/);
  });
});
