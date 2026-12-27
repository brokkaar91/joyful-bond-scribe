import { NO_ANSWERS, answered, questionDay, weekQuestion, type Answers } from '../checkIn';
import { FIRST_DEAL, NOTHING_YET, type Deal, type DealLog, type DealRecord } from '../deal';
import type { AgreedApp } from '../month';
import type { DayUsage } from '../usage';

/** The seventeenth of January 2027 is a Sunday; the week before it runs from the tenth. */
const SUNDAY = new Date(2027, 0, 17, 11);
const WEEK = Array.from({ length: 7 }, (_, i) => `2027-01-${10 + i}`);
const deal: Deal = FIRST_DEAL;
const app = (pkg: string, d: Deal = deal, over = {}): AgreedApp => ({ pkg, saved: { deal: d, started: '2027-01-01', changedAt: 0, ...over } });
const usage: DayUsage[] = WEEK.map((key) => ({ key, perPackage: {}, total: 200 }));
/** One app, day by day: how many minutes, and on which of those days it was hard. */
const week = (pkg: string, minutes: number[], hard: number[] = [], more: Partial<DealRecord> = { emergency: true }): DealLog =>
  Object.fromEntries(WEEK.map((d, i): [string, Record<string, DealRecord>] => [d, { [pkg]: { ...NOTHING_YET, spent: minutes[i]! * 60_000, day: 30, ...(hard.includes(i) ? more : {}) } }]));
const both = (a: DealLog, b: DealLog): DealLog => Object.fromEntries(WEEK.map((d) => [d, { ...a[d], ...b[d] }]));
const ask = (apps: AgreedApp[], log: DealLog, answers: Answers = NO_ANSWERS, now = SUNDAY) => weekQuestion({ apps, log, usage, answers, now });

describe('the question of Sunday', () => {
  it('comes on Sunday, and on Monday for who was away', () => {
    expect(questionDay(SUNDAY)).toBe('2027-01-17');
    expect(questionDay(new Date(2027, 0, 18, 9))).toBe('2027-01-17');
    // A day starts at six: in the night after Sunday it is still Sunday.
    expect(questionDay(new Date(2027, 0, 18, 1))).toBe('2027-01-17');
    expect(questionDay(new Date(2027, 0, 17, 3))).toBeNull();
    for (const d of [19, 20, 21, 22, 23]) expect(questionDay(new Date(2027, 0, d, 12))).toBeNull();
  });

  it('proposes a little less when that was enough on all but one day', () => {
    // 18 minutes on the second-hardest day: about 20, with a little room above it.
    expect(ask([app('ig')], week('ig', [12, 9, 18, 30, 15, 0, 14]))).toMatchObject({ kind: 'less', pkg: 'ig', enough: 20, day: 25 });
    // Far from it: some room above what they needed, not just one step down.
    expect(ask([app('ig', { ...deal, day: 90 })], week('ig', [10, 9, 20, 11, 0, 8, 12]))).toMatchObject({ kind: 'less', enough: 15, day: 20 });
    // Never below ten minutes.
    expect(ask([app('ig', { ...deal, day: 10 })], week('ig', [0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ kind: 'fits' });
    expect(ask([app('ig')], week('ig', [0, 0, 0, 0, 0, 0, 0]))).toMatchObject({ kind: 'less', enough: 0, day: 10 });
  });

  it('proposes a little more after a hard week, before anything else', () => {
    const log = both(week('ig', [30, 30, 30, 30, 30, 30, 30], [0, 2, 5]), week('tt', [5, 5, 5, 5, 5, 5, 5]));
    expect(ask([app('ig'), app('tt')], log)).toMatchObject({ kind: 'more', pkg: 'ig', hard: 3, day: 40, lock: false });
  });

  it('or "used up is used up", when it was the extra minutes', () => {
    const log = week('ig', [35, 30, 40, 30, 35, 30, 30], [0, 2, 4], { extras: 1, extra: 5 * 60_000 });
    expect(ask([app('ig')], log)).toMatchObject({ kind: 'more', hard: 3, lock: true });
    expect(ask([app('ig', { ...deal, lock: true })], log)).toMatchObject({ kind: 'more', lock: false });
  });

  it('says it fits otherwise', () => {
    expect(ask([app('ig')], week('ig', [30, 29, 22, 30, 28, 12, 30], [1]))).toMatchObject({ kind: 'fits', pkg: 'ig' });
    expect(ask([app('ig')], week('ig', [30, 29, 22, 30, 28, 12, 30]))).toMatchObject({ kind: 'fits', pkg: 'ig' });
  });

  it('asks nothing in the first days, after a change, or without a number of minutes', () => {
    const log = week('ig', [15, 9, 14, 18, 12, 0, 16]);
    expect(ask([app('ig', deal, { started: '2027-01-12' })], log)).toBeNull();
    expect(ask([app('ig', deal, { changedAt: new Date(2027, 0, 15, 12).getTime() })], log)).toBeNull();
    expect(ask([app('ig', deal, { next: { deal, day: '2027-01-18' } })], log)).toBeNull();
    expect(ask([app('ig', { ...deal, day: null }), app('tt', { ...deal, day: 0 })], log)).toBeNull();
    expect(ask([], log)).toBeNull();
  });

  it('is asked once a Sunday, and does not come back with what they said no to', () => {
    const log = week('ig', [15, 9, 14, 18, 12, 0, 16]);
    const q = ask([app('ig')], log)!;
    const no = answered(NO_ANSWERS, q, '2027-01-17', false);
    expect(ask([app('ig')], log, no)).toBeNull();
    // Three weeks later it is about something else; after four it may be asked again.
    const later = (sunday: Date) => {
      const shifted = Object.fromEntries(Object.entries(log).map(([d, v]) => [new Date(new Date(`${d}T12:00:00`).getTime() + (sunday.getTime() - SUNDAY.getTime())).toISOString().slice(0, 10), v]));
      return weekQuestion({ apps: [app('ig')], log: shifted, usage: [], answers: no, now: sunday })?.kind;
    };
    expect(later(new Date(2027, 1, 7, 11))).toBe('fits');
    expect(later(new Date(2027, 1, 14, 11))).toBe('less');
  });

  it('takes turns between apps that fit', () => {
    const log = both(week('ig', [30, 30, 30, 30, 30, 30, 30]), week('tt', [30, 30, 30, 30, 30, 20, 30]));
    const first = ask([app('ig'), app('tt')], log)!;
    expect(first).toMatchObject({ kind: 'fits', pkg: 'ig' });
    const answers = { ...answered(NO_ANSWERS, first, '2027-01-10', true), answered: null };
    expect(ask([app('ig'), app('tt')], log, answers)).toMatchObject({ kind: 'fits', pkg: 'tt' });
  });
});
