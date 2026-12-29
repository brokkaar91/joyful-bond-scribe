import { setLanguage } from '../../i18n';
import { FIRST_DEAL, type Deal } from '../deal';
import type { Plan } from '../plan';
import { barOf, leftView, type WidgetState } from '../timeLeft';

const MIN = 60_000;
/** Sixty minutes together, closed from 22:30 to 07:00. */
const deal: Deal = FIRST_DEAL;
/** Thursday 14 January 2027. */
const at = (h: number, m = 0, day = 14, s = 0) => new Date(2027, 0, day, h, m, s);
const state = (over: Partial<WidgetState> = {}): WidgetState => ({ day: '2027-01-14', deal, apps: ['ig', 'tt'], left: 17.4 * MIN, up: false, plans: [], skips: {}, streak: 5, skin: 'classic', ...over });
const study: Plan = { id: 'p', label: 'Study', days: [4], fromHour: 9, toHour: 12, packages: ['*'], unbreakable: false, enabled: true };
afterEach(() => setLanguage('en'));

describe('the turtle on the widget', () => {
  const plain = (t: string) => t.replace(/\u00a0/g, ' ');

  it('has what is left of the day in his shield, and says it in words', () => {
    const v = leftView(state(), at(14))!;
    expect(v).toMatchObject({ pose: 'guard', unit: 'left today', share: 18 / 60 });
    // A minute that is not over is still there.
    expect(plain(v.total)).toBe('18 min');
    expect(plain(leftView(state({ deal: { ...deal, day: 120 }, left: 110 * MIN }), at(14))!.total)).toBe('1h 50m');
  });

  it('goes into his shell when nothing is left, or when they were opened often enough', () => {
    expect(leftView(state({ left: 0, up: true }), at(14))).toMatchObject({ pose: 'hidden', share: 0, total: 'Used up', unit: 'more tomorrow' });
    expect(leftView(state({ up: true }), at(14))).toMatchObject({ pose: 'hidden', share: 0 });
  });

  it('gives every minute back on a new day, also when Turtle Mode did not run', () => {
    expect(plain(leftView(state({ left: 0, up: true }), at(8, 0, 15))!.total)).toBe('60 min'.replace('60 min', plain(leftView(state({ left: 60 * MIN }), at(14))!.total)));
    // Not at midnight: the day starts at 06:00.
    const late = state({ deal: { ...deal, from: null }, left: 0, up: true });
    expect(leftView(late, at(1, 0, 15))).toMatchObject({ pose: 'hidden' });
    expect(leftView(late, at(6, 1, 15))).toMatchObject({ pose: 'guard', share: 1 });
  });

  it('is asleep at night, and says when they open again', () => {
    expect(leftView(state(), at(23))).toMatchObject({ pose: 'sleep', total: 'Good night', unit: 'open at 07:00' });
    setLanguage('nl');
    expect(leftView(state(), at(23))).toMatchObject({ total: 'Welterusten', unit: 'open om 07:00' });
  });

  it('just guards without a maximum, and is nowhere without an agreement', () => {
    expect(leftView(state({ deal: { ...deal, day: null }, left: null }), at(14))).toMatchObject({ pose: 'guard', share: 1, total: 'On guard', unit: 'no maximum' });
    expect(leftView(state({ apps: [] }), at(14))).toBeNull();
  });
});

describe('the bar while everything is closed', () => {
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

  it('is there for a set time that closes them all, by the clock', () => {
    const all = state({ plans: [study] });
    expect(barOf(all, null, at(10, 30).getTime())).toMatchObject({ until: 'Study until 12:00', share: 0.5 });
    expect(barOf(all, null, at(8, 59).getTime())).toBeNull();
    // Not for one that closes only some, or was ended early.
    expect(barOf(state({ plans: [{ ...study, packages: ['ig'] }] }), null, at(10, 30).getTime())).toBeNull();
    expect(barOf({ ...all, skips: { p: at(12).getTime() } }, null, at(10, 30).getTime())).toBeNull();
    // Both at once: what someone tapped just now goes first.
    expect(barOf(all, { startedAt: at(10).getTime(), endsAt: at(11).getTime() }, at(10, 30).getTime())!.until).toBe('Closed until 11:00');
  });
});
