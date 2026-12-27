import { NO_ANSWERS, answered, questionDay, weekQuestion, type Answers } from '../checkIn';
import type { Deal, DealLog, DealRecord } from '../deal';
import type { AgreedApp } from '../month';
import type { DayUsage } from '../usage';

/** The seventeenth of January 2027 is a Sunday; the week before it runs from the tenth. */
const SUNDAY = new Date(2027, 0, 17, 11);
const WEEK = Array.from({ length: 7 }, (_, i) => `2027-01-${10 + i}`);
const deal: Deal = { times: 3, minutes: 10, from: 22.5, lock: true };
const app = (pkg: string, d: Deal = deal, over = {}): AgreedApp => ({ pkg, saved: { deal: d, started: '2027-01-01', changedAt: 0, ...over } });
const usage: DayUsage[] = WEEK.map((key) => ({ key, perPackage: {}, total: 200 }));
/** One app, day by day: how many turns, and on which of those days it was hard. */
const week = (pkg: string, used: number[], hard: number[] = [], times = 3): DealLog =>
  Object.fromEntries(WEEK.map((d, i): [string, Record<string, DealRecord>] => [d, { [pkg]: { used: used[i]!, extra: false, until: 0, times, minutes: 10, emergency: hard.includes(i) } }]));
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

  it('proposes one fewer when that was enough on all but one day', () => {
    expect(ask([app('ig')], week('ig', [2, 1, 2, 3, 2, 0, 2]))).toMatchObject({ kind: 'fewer', pkg: 'ig', enough: 2, times: 2 });
    // Far from it: some room above what they needed, not just one off.
    expect(ask([app('ig', { ...deal, times: 6 })], week('ig', [1, 1, 2, 1, 0, 1, 1], [], 6))).toMatchObject({ kind: 'fewer', enough: 1, times: 2 });
    // Never below once a day.
    expect(ask([app('ig', { ...deal, times: 1 })], week('ig', [0, 0, 0, 0, 0, 0, 0], [], 1))).toMatchObject({ kind: 'fits' });
  });

  it('proposes one more after a hard week, before anything else', () => {
    const log = both(week('ig', [3, 3, 3, 3, 3, 3, 3], [0, 2, 5]), week('tt', [1, 1, 1, 1, 1, 1, 1]));
    expect(ask([app('ig'), app('tt')], log)).toMatchObject({ kind: 'more', pkg: 'ig', hard: 3, times: 4 });
  });

  it('says it fits otherwise', () => {
    expect(ask([app('ig')], week('ig', [3, 3, 2, 3, 3, 1, 3], [1]))).toMatchObject({ kind: 'fits', pkg: 'ig' });
  });

  it('asks nothing in the first days, after a change, or without a number of times', () => {
    const log = week('ig', [2, 1, 2, 2, 2, 0, 2]);
    expect(ask([app('ig', deal, { started: '2027-01-12' })], log)).toBeNull();
    expect(ask([app('ig', deal, { changedAt: new Date(2027, 0, 15, 12).getTime() })], log)).toBeNull();
    expect(ask([app('ig', deal, { next: { deal, day: '2027-01-18' } })], log)).toBeNull();
    expect(ask([app('ig', { ...deal, times: null }), app('tt', { ...deal, times: 0 })], log)).toBeNull();
    expect(ask([], log)).toBeNull();
  });

  it('is asked once a Sunday, and does not come back with what they said no to', () => {
    const log = week('ig', [2, 1, 2, 2, 2, 0, 2]);
    const q = ask([app('ig')], log)!;
    const no = answered(NO_ANSWERS, q, '2027-01-17', false);
    expect(ask([app('ig')], log, no)).toBeNull();
    // Three weeks later it is about something else; after four it may be asked again.
    const later = (sunday: Date) => {
      const shifted = Object.fromEntries(Object.entries(log).map(([d, v]) => [new Date(new Date(`${d}T12:00:00`).getTime() + (sunday.getTime() - SUNDAY.getTime())).toISOString().slice(0, 10), v]));
      return weekQuestion({ apps: [app('ig')], log: shifted, usage: [], answers: no, now: sunday })?.kind;
    };
    expect(later(new Date(2027, 1, 7, 11))).toBe('fits');
    expect(later(new Date(2027, 1, 14, 11))).toBe('fewer');
  });

  it('takes turns between apps that fit', () => {
    const log = both(week('ig', [3, 3, 3, 3, 3, 3, 3]), week('tt', [3, 3, 3, 3, 3, 2, 3]));
    const first = ask([app('ig'), app('tt')], log)!;
    expect(first).toMatchObject({ kind: 'fits', pkg: 'ig' });
    const answers = { ...answered(NO_ANSWERS, first, '2027-01-10', true), answered: null };
    expect(ask([app('ig'), app('tt')], log, answers)).toMatchObject({ kind: 'fits', pkg: 'tt' });
  });
});
