import type { DeepPauseSchedule } from '../deepPause';
import { appSummary, dayLeft, nextLine, stepMinutes, whenUpChoice } from '../rules';
import type { AppNow } from '../simple';

const ALL = [0, 1, 2, 3, 4, 5, 6];
const block = (o: Partial<DeepPauseSchedule>): DeepPauseSchedule =>
  ({ id: 'a', label: 'Night', days: ALL, fromHour: 22.5, toHour: 7, packages: ['x'], unbreakable: false, enabled: true, ...o }) as DeepPauseSchedule;
const app = (o: Partial<AppNow> = {}): AppNow => ({
  packageName: 'x', label: 'X', grant: 60, usedMin: 0, leftMin: 60, leftShare: 1, closed: null, resting: false, ...o,
});
/** A Monday. */
const at = (h: number, m = 0) => new Date(2026, 11, 21, h, m);

describe('version Regels', () => {
  it('steps in fives, from nothing to three hours', () => {
    expect(stepMinutes(0, 1)).toBe(5);
    expect(stepMinutes(5, -1)).toBe(0);
    expect(stepMinutes(0, -1)).toBe(0);
    expect(stepMinutes(42, 1)).toBe(45);
    expect(stepMinutes(42, -1)).toBe(40);
    expect(stepMinutes(180, 1)).toBe(180);
    expect(stepMinutes(240, 1)).toBe(240);
    expect(stepMinutes(240, -1)).toBe(235);
  });

  it('says so when the apps differ in what happens when time is up', () => {
    const rows = [app(), app({ packageName: 'y' })];
    expect(whenUpChoice(rows, [])).toBe('pause');
    expect(whenUpChoice(rows, ['x', 'y', 'other'])).toBe('closed');
    expect(whenUpChoice(rows, ['y'])).toBe('mixed');
  });

  it('keeps your minutes during a Focus, not after "not today anymore"', () => {
    const closed = (why: string) => ({ why, until: 0 }) as unknown as AppNow['closed'];
    expect(dayLeft([app({ leftMin: 20 }), app({ grant: 30, leftMin: 30, closed: closed('focus') })])).toEqual({ left: 50, total: 90 });
    expect(dayLeft([app({ leftMin: 20, closed: closed('not-today') })])).toEqual({ left: 0, total: 60 });
    expect(dayLeft([app({ resting: true }), app({ grant: 'free', leftMin: null }), app({ grant: 'closed', leftMin: null })])).toEqual({ left: 0, total: 0 });
  });

  it('sums up an app', () => {
    expect(appSummary(app(), [block({})], at(14))).toMatch(/^1h a day · closes at (22:30|10:30\sPM)$/);
    expect(appSummary(app(), [block({})], at(23))).toBe('1h a day · closed now');
    expect(appSummary(app({ grant: 'free' }), [block({ packages: ['y'] })], at(14))).toBe('Pause');
    expect(appSummary(app({ grant: 'closed' }), [block({})], at(14))).toBe('Always closed');
    expect(appSummary(app({ resting: true }), [], at(14))).toBe('Rests. Free covers 3 apps');
  });

  it('names the next block, never the one that runs', () => {
    expect(nextLine([], at(14))).toBeNull();
    expect(nextLine([block({ enabled: false })], at(14))).toBeNull();
    expect(nextLine([block({ fromHour: 20 }), block({ label: 'Tea', fromHour: 16, toHour: 17 })], at(14))).toMatch(/^Next: Tea at /);
    expect(nextLine([block({ label: 'Work', days: [2], fromHour: 9, toHour: 12 })], at(14))).toMatch(/^Next: Work tomorrow at /);
    expect(nextLine([block({ label: 'Work', days: [4], fromHour: 9, toHour: 12 })], at(14))).toMatch(/^Next: Work Thursday at /);
    expect(nextLine([block({ days: [1] })], at(23))).toBeNull();
  });
});
